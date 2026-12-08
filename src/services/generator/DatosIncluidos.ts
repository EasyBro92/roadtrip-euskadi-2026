import type { Coordinates } from "../../types";
import { haversineDistanceMeters } from "../../utils/geo";

/**
 * Los sitios que la app lleva ya preparados, para no esperar a internet.
 *
 * "Proponme un viaje" preguntaba en cada búsqueda a tres servidores: dónde
 * está el destino (Nominatim), qué hay cerca (Overpass) y qué es lo más
 * conocido (Wikidata). Cada uno va a rachas y juntos eran casi toda la espera.
 * Ahora GitHub los prepara una vez por semana (`scripts/datos-destinos.mjs`)
 * y se sirven con la app, troceados en cuadrados de 1° para descargar sólo lo
 * que hace falta. Lo descargado se guarda y vale también sin conexión.
 *
 * Todo devuelve `null` cuando no hay datos para esa zona (o no se pudieron
 * leer): entonces el generador pregunta a internet como antes.
 */

/** Un sitio preparado: ya trae lo conocido que es y su foto. */
export interface SitioIncluido {
  wikidataId: string;
  nombre: string;
  coordinates: Coordinates;
  /** Letras de los intereses a los que pertenece, ver `LETRA_DE`. */
  letras: string;
  /** En cuántos idiomas tiene artículo en Wikipedia. */
  relevancia: number;
  foto?: string;
}

/** Cómo se guarda cada interés en los ficheros (`scripts/destinos-cobertura.mjs`). */
export const LETRA_DE = { cultura: "c", monumentos: "m", gastronomia: "g", naturaleza: "n", playa: "p", ocio: "o" } as const;

type FilaTesela = [id: string, nombre: string, lat: number, lon: number, letras: string, relevancia: number, foto?: string];
interface Indice {
  generado?: string;
  teselas: Record<string, { n: number; h: string }>;
}

/** Ver `acortarFoto` en `scripts/datos-destinos.mjs`: "~" es thumb.wikimedia.org. */
const PREFIJO_FOTO = "https://upload.wikimedia.org/wikipedia/commons/thumb/";
const PREFIJO_THUMB = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";

function fotoCompleta(foto: string): string {
  if (foto.startsWith("http")) return foto;
  return foto.startsWith("~") ? PREFIJO_THUMB + foto.slice(1) : PREFIJO_FOTO + foto;
}

function base(): string {
  return `${import.meta.env.BASE_URL ?? "/"}datos/`;
}

async function leer<T>(ruta: string): Promise<T | null> {
  try {
    const res = await fetch(base() + ruta);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

let indice: Promise<Indice | null> | null = null;
const teselas = new Map<string, Promise<SitioIncluido[] | null>>();
const letras = new Map<string, Promise<Record<string, [number, number]> | null>>();

function cargarIndice(): Promise<Indice | null> {
  indice ??= leer<Indice>("destinos/indice.json").then((i) => {
    // Si falló se vuelve a intentar la próxima vez, no se da por vacío.
    if (!i?.teselas) indice = null;
    return i?.teselas ? i : null;
  });
  return indice;
}

function cargarTesela(clave: string, huella: string): Promise<SitioIncluido[] | null> {
  let pendiente = teselas.get(clave);
  if (!pendiente) {
    // La huella en la dirección hace que una semana nueva no se sirva de la caché vieja.
    pendiente = leer<{ s: FilaTesela[] }>(`destinos/${clave}.json?h=${huella}`).then((datos) => {
      if (!datos) {
        teselas.delete(clave);
        return null;
      }
      return datos.s.map(([wikidataId, nombre, lat, lon, l, relevancia, foto]) => ({
        wikidataId,
        nombre,
        coordinates: { latitude: lat, longitude: lon },
        letras: l,
        relevancia,
        foto: foto ? fotoCompleta(foto) : undefined,
      }));
    });
    teselas.set(clave, pendiente);
  }
  return pendiente;
}

/** Los cuadrados de 1° que toca un círculo. Igual que en `destinos-cobertura.mjs`. */
export function teselasDelCirculo(centro: Coordinates, radioM: number): string[] {
  const dLat = radioM / 111320;
  const dLon = radioM / (111320 * Math.max(0.1, Math.cos((centro.latitude * Math.PI) / 180)));
  const claves = new Set<string>();
  for (let a = Math.floor(centro.latitude - dLat); a <= Math.floor(centro.latitude + dLat); a++) {
    for (let o = Math.floor(centro.longitude - dLon); o <= Math.floor(centro.longitude + dLon); o++) claves.add(`${a}_${o}`);
  }
  return [...claves];
}

/** Sin tildes, en minúsculas y sin espacios de más. Igual que en `datos-lugares.mjs`. */
export function normalizarNombre(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export const DatosIncluidos = {
  /**
   * Dónde está un pueblo o ciudad, sin preguntar a nadie. Sólo si el nombre
   * coincide entero ("Bilbao", "san sebastian", "Donostia"): con algo más
   * ("Córdoba, Argentina") se deja a Nominatim, que entiende la frase.
   */
  async buscarLugar(nombre: string): Promise<Coordinates | null> {
    const clave = normalizarNombre(nombre);
    if (clave.length < 2) return null;
    const letra = /^[a-z]/.test(clave) ? clave[0] : "_";
    let pendiente = letras.get(letra);
    if (!pendiente) {
      pendiente = leer<Record<string, [number, number]>>(`lugares/${letra}.json`).then((d) => {
        if (!d) letras.delete(letra);
        return d;
      });
      letras.set(letra, pendiente);
    }
    const encontrado = (await pendiente)?.[clave];
    return encontrado ? { latitude: encontrado[0], longitude: encontrado[1] } : null;
  },

  /**
   * Los sitios a menos de `radioM` de alguno de los puntos. `null` si algún
   * cuadrado necesario no está preparado: entonces lo que hay aquí estaría
   * incompleto y es mejor preguntar a internet.
   */
  async sitiosCerca(puntos: Coordinates[], radioM: number): Promise<SitioIncluido[] | null> {
    if (puntos.length === 0) return [];
    const ind = await cargarIndice();
    if (!ind) return null;

    const claves = [...new Set(puntos.flatMap((p) => teselasDelCirculo(p, radioM)))];
    if (claves.some((c) => !ind.teselas[c])) return null;

    const listas = await Promise.all(claves.map((c) => (ind.teselas[c].n === 0 ? Promise.resolve([]) : cargarTesela(c, ind.teselas[c].h))));
    if (listas.some((l) => l === null)) return null;

    return (listas as SitioIncluido[][]).flat().filter((s) => puntos.some((p) => haversineDistanceMeters(p, s.coordinates) <= radioM));
  },

  /** Cuándo se prepararon los datos (ISO), o null si no hay. */
  async fecha(): Promise<string | null> {
    return (await cargarIndice())?.generado ?? null;
  },

  /** Sólo para las pruebas. */
  _olvidar(): void {
    indice = null;
    teselas.clear();
    letras.clear();
  },
};
