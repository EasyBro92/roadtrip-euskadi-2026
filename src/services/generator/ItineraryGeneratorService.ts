import type { Coordinates, StopCategory } from "../../types";
import { haversineDistanceMeters, pointAlongPath } from "../../utils/geo";
import { GeocodingService } from "../geocoding/GeocodingService";
import { RoutingService } from "../routing/RoutingService";
import { StorageService } from "../storage/StorageService";
import { DatosIncluidos, LETRA_DE, type SitioIncluido } from "./DatosIncluidos";

export type Interes = "cultura" | "gastronomia" | "naturaleza" | "monumentos" | "playa" | "ocio";
export type Ritmo = "tranquilo" | "normal" | "intenso";
export type Transporte = "pie" | "publico" | "coche";

export interface SugerenciaParada {
  name: string;
  category: StopCategory;
  coordinates: Coordinates;
  dayIndex: number;
  recommendedDurationMinutes: number;
  /** Identificador en Wikidata, usado para ordenar por relevancia. */
  wikidataId?: string;
  /** En cuántos idiomas tiene artículo en Wikipedia. Cuanto más, más conocido. */
  relevancia?: number;
  /** Foto del sitio, cuando viene de los datos que lleva la app. */
  foto?: string;
}

/** En qué va la búsqueda, para enseñarlo mientras se espera. */
export type FaseGeneracion = "lugar" | "ruta" | "sitios" | "orden";

/** Recibe cada fase al empezar; `avance` (0–1) sólo en las que tienen varios pasos. */
export type AlAvanzar = (fase: FaseGeneracion, avance?: number) => void;

export interface PeticionEntre {
  origen: string;
  destino: string;
  dias: number;
  intereses: Interes[];
  ritmo: Ritmo;
}

export interface PeticionItinerario {
  destino: string;
  dias: number;
  intereses: Interes[];
  ritmo: Ritmo;
  transporte: Transporte;
}

/**
 * Cada interés se traduce a etiquetas de OpenStreetMap, y a la categoría de
 * parada que usa la app.
 */
const FILTROS: Record<Interes, { osm: string; categoria: StopCategory; minutos: number }> = {
  cultura: { osm: '["tourism"~"museum|gallery"]', categoria: "cultura", minutos: 120 },
  monumentos: { osm: '["historic"~"castle|monument|memorial|ruins|city_gate"]', categoria: "historia", minutos: 60 },
  gastronomia: { osm: '["amenity"~"restaurant|cafe|bar"]', categoria: "gastronomia", minutos: 90 },
  naturaleza: { osm: '["leisure"~"park|nature_reserve"]', categoria: "naturaleza", minutos: 90 },
  playa: { osm: '["natural"="beach"]', categoria: "playa", minutos: 120 },
  ocio: { osm: '["tourism"~"viewpoint|theme_park"]', categoria: "mirador", minutos: 60 },
};

/** Cuántas paradas caben en un día según el ritmo. */
const PARADAS_POR_DIA: Record<Ritmo, number> = { tranquilo: 3, normal: 4, intenso: 6 };

/** Hasta dónde tiene sentido moverse según cómo viajes. */
const RADIO_M: Record<Transporte, number> = { pie: 2000, publico: 6000, coche: 20000 };

const OVERPASS = "https://overpass-api.de/api/interpreter";

interface ElementoOverpass {
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * Construye la consulta de un interés.
 *
 * Dos detalles que costaron encontrarlos y sin los que esto no sirve:
 *
 * 1. `["wikidata"]` filtra por notoriedad. OpenStreetMap sabe qué hay, no qué
 *    merece la pena: de 59 museos en Madrid, los 26 con artículo en Wikipedia
 *    son los que importan. En restaurantes funciona aún mejor — deja Botín y
 *    la Chocolatería San Ginés, y descarta las franquicias.
 *
 * 2. Hay que pedir `relation` además de `node` y `way`. Sin ella se perdían
 *    doce sitios en Madrid, **incluidos el Prado, el Reina Sofía y el Thyssen**.
 */
function bloqueDe(interes: Interes, cerca: string, limite: number): string {
  const partes = ["node", "way", "relation"].map((tipo) => `${tipo}${FILTROS[interes].osm}["wikidata"]["name"]${cerca};`).join("");
  return `(${partes});out center ${limite};`;
}

/**
 * Todos los intereses en **una sola petición**, con un `out` por interés.
 *
 * Antes iba una petición por interés, una detrás de otra: con cuatro
 * intereses eran cuatro viajes a un servidor que a menudo hace cola, y la
 * pantalla se quedaba un buen rato en "Buscando sitios…". Con un `out` por
 * bloque cada interés conserva su tope de 40, así que el reparto no cambia,
 * y Overpass lo atiende como una sola consulta, que además le pesa menos.
 */
export function consultaPorIntereses(intereses: Interes[], centro: Coordinates, radio: number): string {
  const cerca = `(around:${radio},${centro.latitude},${centro.longitude})`;
  return `[out:json][timeout:40];${intereses.map((i) => bloqueDe(i, cerca, 40)).join("")}`;
}

/**
 * Servidores de Overpass, en orden de preferencia.
 *
 * El principal va a rachas: un día responde en medio segundo y al siguiente
 * deja la petición en cola un minuto para acabar en 504. Si no contesta a
 * tiempo se prueba el de Private.coffee, que es otra instalación pública con
 * los mismos datos. Uno detrás del otro, nunca a la vez: los dos son
 * servidores donados y lanzar la misma consulta a ambos sería abusar.
 */
const SERVIDORES_OVERPASS = [OVERPASS, "https://overpass.private.coffee/api/interpreter"];

/** Lo que se espera a un servidor antes de pasar al siguiente. */
const ESPERA_MAXIMA_MS = 25000;

/**
 * Caché en disco de las respuestas de Overpass.
 *
 * Lo que hay en una ciudad no cambia de un día para otro, y lo normal es
 * generar, cambiar el ritmo o los días y volver a generar: sin esto cada
 * vuelta era otra espera entera. Se guardan sólo los datos que se usan, no la
 * respuesta completa, para que quepa en localStorage.
 */
const CACHE_OVERPASS = "generador-overpass";
const CADUCIDAD_OVERPASS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CONSULTAS_GUARDADAS = 20;
/** Las únicas etiquetas que mira el generador. */
const ETIQUETAS_UTILES = ["name", "wikidata", "tourism", "historic", "amenity", "leisure", "natural"];

type CacheOverpass = Record<string, { en: number; elementos: ElementoOverpass[] }>;

function recortar(el: ElementoOverpass): ElementoOverpass {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  const tags: Record<string, string> = {};
  for (const k of ETIQUETAS_UTILES) if (el.tags?.[k]) tags[k] = el.tags[k];
  return { type: el.type, lat, lon, tags };
}

/**
 * Pide una consulta a Overpass, mirando antes en la caché.
 *
 * Devuelve `null` si ningún servidor responde, para que quien llama decida si
 * eso es un error o se puede seguir sin esos datos.
 */
export async function pedirOverpass(consulta: string): Promise<ElementoOverpass[] | null> {
  const guardadas = StorageService.get<CacheOverpass>(CACHE_OVERPASS, {});
  const previa = guardadas[consulta];
  if (previa && Date.now() - previa.en < CADUCIDAD_OVERPASS_MS) return previa.elementos;

  for (const servidor of SERVIDORES_OVERPASS) {
    const corte = new AbortController();
    const temporizador = setTimeout(() => corte.abort(), ESPERA_MAXIMA_MS);
    try {
      const res = await fetch(servidor, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(consulta)}`,
        signal: corte.signal,
      });
      if (!res.ok) continue;
      const datos: { elements?: ElementoOverpass[] } = await res.json();
      const elementos = (datos.elements ?? []).map(recortar);

      // Se guarda junto a las más recientes; las más viejas salen primero.
      const entradas = Object.entries({ ...guardadas, [consulta]: { en: Date.now(), elementos } })
        .filter(([, v]) => Date.now() - v.en < CADUCIDAD_OVERPASS_MS)
        .sort(([, a], [, b]) => a.en - b.en)
        .slice(-MAX_CONSULTAS_GUARDADAS);
      StorageService.set(CACHE_OVERPASS, Object.fromEntries(entradas));
      return elementos;
    } catch {
      // Sin conexión o se pasó de tiempo: se prueba con el siguiente.
    } finally {
      clearTimeout(temporizador);
    }
  }
  return null;
}

async function buscarIntereses(intereses: Interes[], centro: Coordinates, radio: number): Promise<SugerenciaParada[]> {
  const elementos = await pedirOverpass(consultaPorIntereses(intereses, centro, radio));
  if (!elementos) {
    // Lo ya guardado sirve sin conexión; sólo si no había nada se avisa.
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("No hay conexión con OpenStreetMap. Comprueba la cobertura y vuelve a intentarlo.");
    }
    throw new Error("OpenStreetMap está saturado ahora mismo. Vuelve a intentarlo en un minuto.");
  }

  const vistos = new Set<string>();
  const encontradas: SugerenciaParada[] = [];

  for (const el of elementos) {
    const nombre = el.tags?.name;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const interes = el.tags ? interesDe(el.tags, intereses) : null;
    // El mismo sitio aparece a veces como nodo y como relación, o en dos intereses.
    if (!nombre || lat == null || lon == null || !interes || vistos.has(nombre)) continue;
    vistos.add(nombre);

    encontradas.push({
      name: nombre,
      category: FILTROS[interes].categoria,
      coordinates: { latitude: lat, longitude: lon },
      dayIndex: 1,
      recommendedDurationMinutes: FILTROS[interes].minutos,
      wikidataId: el.tags?.wikidata,
    });
  }
  return encontradas;
}

/**
 * Puntúa las paradas por en cuántos idiomas tienen artículo en Wikipedia.
 *
 * Sin esto, al recortar la lista mandaba el orden en que Overpass devuelve
 * las cosas, que es arbitrario: en la primera prueba con Madrid el Museo de
 * Cera le quitó el sitio al Prado. El Prado tiene artículo en 80 idiomas y el
 * de Cera en unos pocos, así que esta señal los separa bien.
 *
 * Es **una sola petición** para hasta 50 sitios, y si falla no pasa nada: se
 * sigue con el orden que hubiera.
 */
/**
 * Lo ya puntuado se guarda: cuántos idiomas tiene un artículo casi no cambia,
 * y así volver a generar el mismo sitio no tiene que esperar a Wikidata.
 */
const CACHE_RELEVANCIA = "generador-relevancia";
const MAX_RELEVANCIAS = 3000;

async function puntuarPorRelevancia(paradas: SugerenciaParada[]): Promise<void> {
  const conocidas = StorageService.get<Record<string, number>>(CACHE_RELEVANCIA, {});
  // Las que vienen de los datos de la app ya traen su puntuación.
  const sinPuntuar = paradas.filter((p) => p.relevancia == null);
  if (sinPuntuar.length === 0) return;
  const todas = [...new Set(sinPuntuar.map((p) => p.wikidataId).filter((id): id is string => !!id))];
  const faltan = todas.filter((id) => conocidas[id] == null);

  // Bloques de 50, que es lo que admite Wikidata, y todos a la vez: antes
  // iban uno detrás de otro y en un viaje largo eran varias esperas seguidas.
  const bloques: string[][] = [];
  for (let i = 0; i < faltan.length; i += 50) bloques.push(faltan.slice(i, i + 50));
  const nuevas = await Promise.all(bloques.map(pedirRelevancia));

  const nuevasJuntas = Object.assign({}, ...nuevas) as Record<string, number>;
  if (Object.keys(nuevasJuntas).length > 0) {
    const entradas = Object.entries({ ...conocidas, ...nuevasJuntas }).slice(-MAX_RELEVANCIAS);
    StorageService.set(CACHE_RELEVANCIA, Object.fromEntries(entradas));
  }
  for (const parada of sinPuntuar) {
    const id = parada.wikidataId;
    parada.relevancia = id ? (nuevasJuntas[id] ?? conocidas[id] ?? 0) : 0;
  }
}

/** Una petición a Wikidata. Si falla no pasa nada: se sigue con peor orden. */
async function pedirRelevancia(ids: string[]): Promise<Record<string, number>> {
  try {
    const url =
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join("|")}` +
      `&props=sitelinks&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return {};
    const datos: { entities?: Record<string, { sitelinks?: Record<string, unknown> }> } = await res.json();
    const porId: Record<string, number> = {};
    for (const [id, entidad] of Object.entries(datos.entities ?? {})) porId[id] = Object.keys(entidad.sitelinks ?? {}).length;
    return porId;
  } catch {
    return {};
  }
}

/**
 * Ordena las paradas encadenando siempre la más cercana a la anterior, para
 * que cada día quede en una zona y no cruces la ciudad de lado a lado.
 */
function encadenarPorCercania(paradas: SugerenciaParada[], desde: Coordinates): SugerenciaParada[] {
  const pendientes = [...paradas];
  const ruta: SugerenciaParada[] = [];
  let actual = desde;

  while (pendientes.length > 0) {
    let mejor = 0;
    let mejorDistancia = Infinity;
    pendientes.forEach((p, i) => {
      const d = haversineDistanceMeters(actual, p.coordinates);
      if (d < mejorDistancia) {
        mejorDistancia = d;
        mejor = i;
      }
    });
    const [elegida] = pendientes.splice(mejor, 1);
    ruta.push(elegida);
    actual = elegida.coordinates;
  }
  return ruta;
}

/**
 * Reparte por días poniendo las comidas donde tocan.
 *
 * Antes se encadenaba todo por cercanía y luego se cortaba en días, y los
 * restaurantes, que suelen estar juntos en el centro, salían seguidos: el
 * día 1 de Bilbao eran tres restaurantes y un museo, cuatro horas y media
 * comiendo. Ahora los sitios para ver se encadenan y se reparten primero, y
 * a cada día se le pone una comida a media jornada y, si el ritmo da para
 * ello, una cena al final: la más cercana al sitio que va justo antes.
 */
/** Comida a diario; con ritmo intenso, también cena. */
export function comidasAlDia(porDia: number): number {
  return porDia >= 6 ? 2 : 1;
}

export function repartirConComidas(paradas: SugerenciaParada[], porDia: number, dias: number, centro: Coordinates): SugerenciaParada[] {
  const comidas = paradas.filter((p) => p.category === "gastronomia");
  const sitios = paradas.filter((p) => p.category !== "gastronomia");
  // Sólo comida, o sólo sitios: no hay nada que intercalar.
  if (comidas.length === 0 || sitios.length === 0) {
    const ordenadas = encadenarPorCercania(paradas, centro);
    ordenadas.forEach((p, i) => (p.dayIndex = Math.floor(i / porDia) + 1));
    return ordenadas;
  }

  const comidasPorDia = Math.min(comidasAlDia(porDia), Math.ceil(comidas.length / dias));
  // Repartidos a partes iguales: si hay pocos sitios, mejor 2-2-2 que 3-3-0
  // con un último día que sólo es un restaurante.
  const sitiosPorDia = Math.max(1, Math.min(porDia - comidasPorDia, Math.ceil(sitios.length / dias)));
  const ruta = encadenarPorCercania(sitios, centro);
  const quedan = [...comidas];
  const masCercana = (punto: Coordinates): SugerenciaParada | null => {
    if (quedan.length === 0) return null;
    let mejor = 0;
    quedan.forEach((c, i) => {
      if (haversineDistanceMeters(punto, c.coordinates) < haversineDistanceMeters(punto, quedan[mejor].coordinates)) mejor = i;
    });
    return quedan.splice(mejor, 1)[0];
  };

  const salida: SugerenciaParada[] = [];
  for (let d = 1; d <= dias; d++) {
    const delDia = ruta.slice((d - 1) * sitiosPorDia, d * sitiosPorDia);
    if (delDia.length === 0 && quedan.length === 0) break;
    const dia: SugerenciaParada[] = [];
    // La comida, después de la primera mitad de la mañana.
    const mitad = Math.ceil(delDia.length / 2);
    dia.push(...delDia.slice(0, mitad));
    const comida = masCercana(dia[dia.length - 1]?.coordinates ?? centro);
    if (comida) dia.push(comida);
    dia.push(...delDia.slice(mitad));
    // La cena, al final, si el ritmo deja sitio para dos comidas.
    if (comidasPorDia >= 2 && delDia.length > 0) {
      const cena = masCercana(dia[dia.length - 1].coordinates);
      if (cena) dia.push(cena);
    }
    for (const p of dia) salida.push({ ...p, dayIndex: d });
  }
  return salida;
}

/** Cuánto se aparta uno de la carretera para ver algo: 15 km, unos 15 minutos. */
const DESVIO_M = 15000;

/** Como mucho tantas consultas a Overpass por viaje, aunque sea muy largo. */
const MAX_MUESTRAS = 8;

/**
 * Una sola consulta para todo el trayecto: un bloque por punto de muestra,
 * cada uno con todos los intereses y su propio tope de 30.
 *
 * Antes era una petición por punto, en serie: en un viaje de varios días eran
 * hasta ocho esperas seguidas a Overpass, y era con diferencia lo más lento
 * de "Proponme un viaje". Con un `out` por bloque cada tramo conserva su
 * cupo, así que lo que sale no cambia.
 */
export function consultaAlLargo(intereses: Interes[], puntos: Coordinates[], radio: number): string {
  const bloques = puntos.map((p) => {
    const cerca = `(around:${radio},${p.latitude},${p.longitude})`;
    const partes = intereses
      .flatMap((i) => ["node", "way", "relation"].map((tipo) => `${tipo}${FILTROS[i].osm}["wikidata"]["name"]${cerca};`))
      .join("");
    return `(${partes});out center 30;`;
  });
  return `[out:json][timeout:60];${bloques.join("")}`;
}

/** A qué interés pertenece un elemento devuelto por la consulta conjunta. */
function interesDe(tags: Record<string, string>, intereses: Interes[]): Interes | null {
  for (const i of intereses) {
    const [, clave, valor] = FILTROS[i].osm.match(/\["(\w+)"[~=]"([^"]+)"\]/) ?? [];
    if (clave && valor && tags[clave] && new RegExp(`^(${valor})$`).test(tags[clave])) return i;
  }
  return null;
}

/** Puntos repartidos a lo largo del trayecto, sin contar los extremos. */
export function puntosAlLargo(trayecto: Coordinates[], cuantos: number): { punto: Coordinates; progreso: number }[] {
  if (trayecto.length < 2 || cuantos < 1) return [];
  return Array.from({ length: cuantos }, (_, i) => {
    const progreso = (i + 1) / (cuantos + 1);
    return { punto: pointAlongPath(trayecto, progreso).point, progreso };
  });
}

/** El progreso (0–1) del punto de muestra más cercano a un sitio. */
export function muestraMasCercana(muestras: { punto: Coordinates; progreso: number }[], sitio: Coordinates): number {
  let mejor = muestras[0]?.progreso ?? 0;
  let mejorDistancia = Infinity;
  for (const m of muestras) {
    const d = haversineDistanceMeters(m.punto, sitio);
    if (d < mejorDistancia) {
      mejorDistancia = d;
      mejor = m.progreso;
    }
  }
  return mejor;
}

/**
 * Reparte las candidatas en días según por dónde caen del trayecto: el día 1
 * lo que hay en el primer tramo, el último lo que queda cerca del destino.
 * Dentro de cada día van las más conocidas, y en el orden en que se pasa por
 * ellas.
 */
export function repartirPorTramos(
  candidatas: (SugerenciaParada & { progreso: number })[],
  dias: number,
  porDia: number,
): SugerenciaParada[] {
  const salida: SugerenciaParada[] = [];
  for (let d = 1; d <= dias; d++) {
    const desde = (d - 1) / dias;
    const hasta = d / dias;
    const delTramo = candidatas
      .filter((c) => c.progreso >= desde && (c.progreso < hasta || (d === dias && c.progreso <= 1)))
      .sort((a, b) => (b.relevancia ?? 0) - (a.relevancia ?? 0))
      .slice(0, porDia)
      .sort((a, b) => a.progreso - b.progreso);
    for (const c of delTramo) {
      const { progreso: _progreso, ...parada } = c;
      salida.push({ ...parada, dayIndex: d });
    }
  }
  return salida;
}

/**
 * Dónde está un sitio: primero en los datos de la app, que es instantáneo y
 * funciona sin conexión, y si no está, preguntando a Nominatim.
 */
export async function ubicar(nombre: string): Promise<Coordinates | null> {
  const incluido = await DatosIncluidos.buscarLugar(nombre);
  if (incluido) return incluido;
  const [encontrado] = await GeocodingService.search(nombre, { limit: 1 });
  return encontrado?.coordinates ?? null;
}

/** Los sitios de los datos de la app que encajan con los intereses, ya como paradas. */
export function sugerenciasIncluidas(sitios: SitioIncluido[], intereses: Interes[]): SugerenciaParada[] {
  const vistos = new Set<string>();
  const salida: SugerenciaParada[] = [];
  for (const sitio of sitios) {
    // El orden de los intereses manda, igual que con `interesDe`.
    const interes = intereses.find((i) => sitio.letras.includes(LETRA_DE[i]));
    if (!interes || vistos.has(sitio.nombre)) continue;
    vistos.add(sitio.nombre);
    salida.push({
      name: sitio.nombre,
      category: FILTROS[interes].categoria,
      coordinates: sitio.coordinates,
      dayIndex: 1,
      recommendedDurationMinutes: FILTROS[interes].minutos,
      wikidataId: sitio.wikidataId,
      relevancia: sitio.relevancia,
      foto: sitio.foto,
    });
  }
  return salida;
}


const TODOS_LOS_INTERESES: Interes[] = ["cultura", "monumentos", "naturaleza", "ocio", "gastronomia", "playa"];

/**
 * Busca sitios y, si salen pocos, amplía sola en vez de rendirse.
 *
 * Antes se buscaba sólo a 2 km andando y sólo lo que se había marcado: en
 * Amalfi no hay "playa" a 2 km en los datos, en Cangas de Onís no había nada,
 * y tras once preguntas la propuesta salía vacía. Ahora se abre el radio
 * (andando, luego en transporte, luego en coche) y, si aún faltan, se suman
 * otros intereses. Si los datos de la app no tienen la zona o se quedan
 * cortos, se pregunta a internet. `nota` dice qué se ha ampliado.
 */
async function buscarConMargen(
  centro: Coordinates,
  intereses: Interes[],
  transporte: Transporte,
  deseadas: number,
): Promise<{ candidatas: SugerenciaParada[]; desdeIncluidos: boolean; nota?: string }> {
  const minimo = Math.max(3, Math.ceil(deseadas * 0.6));
  const base = RADIO_M[transporte];
  const radios = [...new Set([base, Math.max(base, 6000), Math.max(base, 20000), 40000])];
  const ampliados = [...new Set([...intereses, ...TODOS_LOS_INTERESES])];

  let mejor: { candidatas: SugerenciaParada[]; desdeIncluidos: boolean; radio: number; todos: boolean } = {
    candidatas: [],
    desdeIncluidos: false,
    radio: base,
    todos: false,
  };
  const quedarse = (c: SugerenciaParada[], desdeIncluidos: boolean, radio: number, todos: boolean) => {
    if (c.length > mejor.candidatas.length) mejor = { candidatas: c, desdeIncluidos, radio, todos };
  };

  for (const lista of [intereses, ampliados]) {
    const todos = lista === ampliados;
    for (const radio of radios) {
      const incluidos = await DatosIncluidos.sitiosCerca([centro], radio);
      if (incluidos) quedarse(sugerenciasIncluidas(incluidos, lista), true, radio, todos);
      if (mejor.candidatas.length >= minimo) break;
    }
    if (mejor.candidatas.length >= minimo) break;
  }

  // Los datos de la app no tienen la zona o no tienen nada: a internet. La
  // primera consulta es la de siempre (lo elegido, a su radio) y sus fallos
  // se explican; sólo si vuelve vacía se amplía.
  if (mejor.candidatas.length === 0) {
    quedarse(await buscarIntereses(intereses, centro, base), false, base, false);
    for (const radio of [Math.max(base, 6000), 25000]) {
      if (mejor.candidatas.length > 0) break;
      try {
        quedarse(await buscarIntereses(ampliados, centro, radio), false, radio, true);
      } catch {
        // Sin conexión: se queda con lo que haya.
      }
    }
  }

  const partes: string[] = [];
  if (mejor.radio > base) partes.push(`he buscado hasta ${Math.round(mejor.radio / 1000)} km del centro`);
  if (mejor.todos) partes.push("he añadido otros planes además de los que elegiste");
  const nota = mejor.candidatas.length && partes.length ? `Había poco justo en el centro, así que ${partes.join(" y ")}.` : undefined;
  return { candidatas: mejor.candidatas, desdeIncluidos: mejor.desdeIncluidos, nota };
}

export const ItineraryGeneratorService = {
  /**
   * "Voy de A a B en N días, ¿qué veo por el camino?"
   *
   * Busca sitios a menos de 15 km de la carretera (o de la línea recta si no
   * hay servicio de rutas), repartidos en N tramos: cada día ve lo de su
   * tramo. Sale de A el primer día y llega a B el último.
   */
  async generateEntre(peticion: PeticionEntre, alAvanzar: AlAvanzar = () => {}): Promise<{ paradas: SugerenciaParada[]; km: number | null; datosDel?: string | null }> {
    alAvanzar("lugar");
    // A la vez: si una ya estaba buscada sale de la caché al instante, y si
    // no, el turno de Nominatim las pone en fila igualmente.
    const [desde, hasta] = await Promise.all([ubicar(peticion.origen), ubicar(peticion.destino)]);
    if (!desde) throw new Error(`No encuentro "${peticion.origen}".`);
    if (!hasta) throw new Error(`No encuentro "${peticion.destino}".`);

    alAvanzar("ruta");
    const tramo = await RoutingService.routeBetweenStops({ fromStopId: "origen", toStopId: "destino", from: desde, to: hasta });
    const trayecto = tramo.geometry.length >= 2 ? tramo.geometry : [desde, hasta];

    const intereses = peticion.intereses.length > 0 ? peticion.intereses : (["monumentos", "naturaleza", "ocio"] as Interes[]);
    const muestras = puntosAlLargo(trayecto, Math.min(MAX_MUESTRAS, Math.max(2, peticion.dias * 2)));

    const candidatas: (SugerenciaParada & { progreso: number })[] = [];
    const vistos = new Set<string>();
    alAvanzar("sitios");
    const puntos = muestras.map((m) => m.punto);
    const incluidos = await DatosIncluidos.sitiosCerca(puntos, DESVIO_M);
    if (incluidos) {
      for (const s of sugerenciasIncluidas(incluidos, intereses)) candidatas.push({ ...s, progreso: muestraMasCercana(muestras, s.coordinates) });
    }
    // Si no responde ningún servidor se sigue con salida y llegada: el viaje
    // sale más vacío, pero sale, como cuando fallaba algún punto suelto.
    const elementos = incluidos ? [] : ((await pedirOverpass(consultaAlLargo(intereses, puntos, DESVIO_M))) ?? []);
    for (const el of elementos) {
      const nombre = el.tags?.name;
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const interes = el.tags ? interesDe(el.tags, intereses) : null;
      if (!nombre || lat == null || lon == null || !interes || vistos.has(nombre)) continue;
      vistos.add(nombre);
      const coordinates = { latitude: lat, longitude: lon };
      candidatas.push({
        name: nombre,
        category: FILTROS[interes].categoria,
        coordinates,
        dayIndex: 1,
        recommendedDurationMinutes: FILTROS[interes].minutos,
        wikidataId: el.tags?.wikidata,
        // Al llegar todo junto ya no se sabe de qué punto salió cada sitio:
        // se le asigna el más cercano, que es el tramo por el que se pasa.
        progreso: muestraMasCercana(muestras, coordinates),
      });
    }

    alAvanzar("orden");
    await puntuarPorRelevancia(candidatas);

    const porDia = Math.max(1, PARADAS_POR_DIA[peticion.ritmo] - 1);
    const enRuta = repartirPorTramos(candidatas, peticion.dias, porDia);

    const extremo = (nombre: string, coordinates: Coordinates, dayIndex: number): SugerenciaParada => ({
      name: nombre,
      category: "ciudad",
      coordinates,
      dayIndex,
      recommendedDurationMinutes: 60,
    });
    const paradas = [
      extremo(peticion.origen.trim(), desde, 1),
      ...enRuta,
      extremo(peticion.destino.trim(), hasta, peticion.dias),
    ];

    return {
      paradas,
      km: tramo.distanceMeters != null ? Math.round(tramo.distanceMeters / 1000) : null,
      datosDel: incluidos ? await DatosIncluidos.fecha() : null,
    };
  },

  /**
   * Propone un itinerario para un destino. Es un punto de partida para editar,
   * no una guía: sale de datos abiertos, que aciertan en qué hay y dónde, pero
   * no ordenan por calidad más allá de tener artículo en Wikipedia.
   */
  async generate(
    peticion: PeticionItinerario,
    alAvanzar: AlAvanzar = () => {},
  ): Promise<{ centro: Coordinates; paradas: SugerenciaParada[]; datosDel?: string | null; nota?: string }> {
    alAvanzar("lugar");
    const centro = await ubicar(peticion.destino);
    if (!centro) throw new Error(`No encuentro "${peticion.destino}".`);

    const intereses = peticion.intereses.length > 0 ? peticion.intereses : (["cultura", "monumentos"] as Interes[]);
    const porDiaMinimo = PARADAS_POR_DIA[peticion.ritmo];

    alAvanzar("sitios");
    const { candidatas, desdeIncluidos, nota } = await buscarConMargen(centro, intereses, peticion.transporte, porDiaMinimo * peticion.dias);
    if (candidatas.length === 0) return { centro, paradas: [] };
    /** Si los sitios salieron de los datos de la app, de qué día son. */
    const datosDel = desdeIncluidos ? await DatosIncluidos.fecha() : null;

    alAvanzar("orden");
    await puntuarPorRelevancia(candidatas);

    const porDia = PARADAS_POR_DIA[peticion.ritmo];
    const total = Math.min(candidatas.length, porDia * peticion.dias);

    // Se reparten los intereses antes de recortar, para que un día de "cultura
    // y gastronomía" no salgan seis museos y ni un sitio donde comer. Dentro de
    // cada interés van primero los más conocidos.
    const porInteres = new Map<StopCategory, SugerenciaParada[]>();
    for (const c of candidatas) porInteres.set(c.category, [...(porInteres.get(c.category) ?? []), c]);
    for (const lista of porInteres.values()) lista.sort((a, b) => (b.relevancia ?? 0) - (a.relevancia ?? 0));

    const equilibradas: SugerenciaParada[] = [];
    // Las comidas tienen tope: una al día (dos con ritmo intenso). Si no,
    // con "Museos y Comer bien" medio viaje eran restaurantes.
    const topeComidas = comidasAlDia(porDia) * peticion.dias;
    let comidas = 0;
    let quedan = true;
    while (equilibradas.length < total && quedan) {
      quedan = false;
      for (const [categoria, lista] of porInteres.entries()) {
        if (categoria === "gastronomia" && comidas >= topeComidas && porInteres.size > 1) continue;
        const siguiente = lista.shift();
        if (!siguiente) continue;
        quedan = true;
        if (categoria === "gastronomia") comidas++;
        equilibradas.push(siguiente);
        if (equilibradas.length >= total) break;
      }
    }

    const ordenadas = repartirConComidas(equilibradas, porDia, peticion.dias, centro);

    return { centro, paradas: ordenadas, datosDel, nota };
  },
};
