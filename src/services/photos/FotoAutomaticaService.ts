import type { Coordinates, StopCategory } from "../../types";
import { haversineDistanceMeters } from "../../utils/geo";
import { StorageService } from "../storage/StorageService";

/**
 * Una foto para un sitio que no la trae, sin que nadie tenga que buscarla.
 *
 * Las paradas del viaje de fábrica llevan su foto pegada en los datos. Las
 * del catálogo de Explorar, las del generador y las que añades tú no llevan
 * ninguna, y eran la mayoría de las tarjetas: un cuadrado de color con un
 * icono. Aquí se pregunta a Wikipedia por el artículo que se llama igual que
 * el sitio y se usa su imagen principal.
 *
 * Dos comprobaciones para no enseñar la foto de otro sitio:
 *
 *  - El artículo tiene que estar geolocalizado a menos de 40 km de la parada.
 *    "Pamplona" a secas puede ser la de Colombia y "Córdoba" la de Argentina;
 *    con la distancia, un homónimo no pasa. Un artículo sin coordenadas (una
 *    página de desambiguación, un apellido) tampoco.
 *  - La imagen no puede ser un escudo, una bandera ni un mapa, que es lo que
 *    muchos artículos de municipios llevan primero.
 *
 * Si no hay foto buena no se pone ninguna: se queda el icono de la categoría,
 * que es mejor que una foto equivocada.
 *
 * Cada sitio se pregunta una sola vez: el resultado —también el "no hay"— se
 * guarda en el móvil. La imagen en sí la guarda el service worker.
 */

export interface LugarConFoto {
  nombre: string;
  coordinates: Coordinates;
  category?: StopCategory;
}

interface Entrada {
  /** URL de la foto, o null si se buscó y no había. */
  u: string | null;
  /** Cuándo se buscó, en milisegundos. */
  t: number;
}

const CLAVE = "fotos-automaticas";
const MAX_ENTRADAS = 800;
const RADIO_MAXIMO_M = 40_000;
/** Un "no hay" caduca: los artículos ganan foto con el tiempo. */
const REINTENTAR_TRAS_MS = 30 * 24 * 60 * 60 * 1000;
const WIKIS = ["es", "en"] as const;

/** Un hotel o un aparcamiento no tienen artículo; lo que saliera sería de otra cosa. */
const SIN_FOTO_AUTOMATICA: StopCategory[] = ["hotel", "aparcamiento"];

const NO_ES_FOTO = ["bandera", "flag", "escudo", "coat_of_arms", "blason", "escut", "wappen", "stemma", "logo", "locator", "location_map", "mapa_", "_map", ".svg"];

let memoria: Record<string, Entrada> | null = null;

function cache(): Record<string, Entrada> {
  memoria ??= StorageService.get<Record<string, Entrada>>(CLAVE, {});
  return memoria;
}

function guardar(clave: string, url: string | null): void {
  const todas = cache();
  todas[clave] = { u: url, t: Date.now() };

  const claves = Object.keys(todas);
  if (claves.length > MAX_ENTRADAS) {
    // Fuera las más antiguas: son las de viajes que ya no se miran.
    claves
      .sort((a, b) => todas[a].t - todas[b].t)
      .slice(0, claves.length - MAX_ENTRADAS)
      .forEach((c) => delete todas[c]);
  }
  StorageService.set(CLAVE, todas);
}

export function claveDe(lugar: LugarConFoto): string {
  const { latitude, longitude } = lugar.coordinates;
  return `${lugar.nombre.trim().toLowerCase()}|${latitude.toFixed(2)},${longitude.toFixed(2)}`;
}

export function esFotoDeVerdad(url: string): boolean {
  const u = decodeURIComponent(url).toLowerCase();
  return !NO_ES_FOTO.some((palabra) => u.includes(palabra));
}

interface PaginaWiki {
  title?: string;
  missing?: boolean;
  thumbnail?: { source?: string };
  coordinates?: { lat: number; lon: number }[];
}

interface RespuestaWiki {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: PaginaWiki[];
  };
}

function fotoDeLaPagina(pagina: PaginaWiki | undefined, lugar: LugarConFoto): string | null {
  const foto = pagina?.thumbnail?.source;
  const donde = pagina?.coordinates?.[0];
  if (!pagina || pagina.missing || !foto || !donde) return null;
  if (!esFotoDeVerdad(foto)) return null;
  const metros = haversineDistanceMeters(lugar.coordinates, { latitude: donde.lat, longitude: donde.lon });
  return metros <= RADIO_MAXIMO_M ? foto : null;
}

/** El título tal y como se le pregunta a Wikipedia ("|" separa títulos en la API). */
function tituloDe(lugar: LugarConFoto): string {
  return lugar.nombre.trim().replace(/\|/g, " ");
}

/**
 * Pregunta por muchos sitios en una sola llamada.
 *
 * Antes era una llamada por sitio, de dos en dos, y primero en español y
 * luego en inglés: una pantalla con treinta tarjetas (Explorar, el inicio, un
 * itinerario largo) tardaba decenas de llamadas en tener todas sus fotos, y
 * en el móvil se veían llegar una a una durante muchos segundos. La API deja
 * pedir hasta cincuenta títulos a la vez, así que ahora va una por tanda.
 *
 * `colimit=max` y `pilimit=max` hacen falta: sin ellos la API sólo da las
 * coordenadas de los diez primeros, y el resto se descartaría por no tenerlas.
 * La miniatura se pide de 500 px, uno de los anchos que Wikimedia tiene ya
 * hechos: los demás anchos los sirve más lento, o los limita.
 */
async function preguntarLote(wiki: string, lugares: LugarConFoto[]): Promise<(string | null)[]> {
  const titulos = [...new Set(lugares.map(tituloDe))];
  const url =
    `https://${wiki}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titulos.join("|"))}` +
    "&redirects=1&prop=pageimages%7Ccoordinates&piprop=thumbnail&pithumbsize=500&pilimit=max&colimit=max" +
    "&format=json&formatversion=2&origin=*";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Wikipedia respondió ${res.status}`);

  const datos = (await res.json()) as RespuestaWiki;
  const paginas = datos.query?.pages ?? [];
  const porTitulo = new Map(paginas.filter((p) => p.title).map((p) => [p.title!, p]));
  const normalizado = new Map((datos.query?.normalized ?? []).map((n) => [n.from, n.to]));
  const redirigido = new Map((datos.query?.redirects ?? []).map((r) => [r.from, r.to]));

  return lugares.map((lugar) => {
    let titulo = tituloDe(lugar);
    titulo = normalizado.get(titulo) ?? titulo;
    titulo = redirigido.get(titulo) ?? titulo;
    // Con un solo título la página es esa aunque no traiga el nombre.
    const pagina = porTitulo.get(titulo) ?? (titulos.length === 1 && paginas.length === 1 ? paginas[0] : undefined);
    return fotoDeLaPagina(pagina, lugar);
  });
}

/** Como mucho dos tandas a la vez. */
const SIMULTANEAS = 2;
/** Lo que la API acepta por llamada. */
const TANDA_MAXIMA = 50;
/** Lo que se espera a juntar sitios antes de preguntar: lo que tarda en pintarse una lista. */
const ESPERA_TANDA_MS = 30;

let enCurso = 0;
const cola: (() => void)[] = [];
const pendientes = new Map<string, Promise<string | null>>();

function turno<T>(tarea: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const lanzar = () => {
      enCurso++;
      tarea()
        .then(resolve, reject)
        .finally(() => {
          enCurso--;
          cola.shift()?.();
        });
    };
    if (enCurso < SIMULTANEAS) lanzar();
    else cola.push(lanzar);
  });
}

interface Peticion {
  lugar: LugarConFoto;
  resolver: (foto: string | null) => void;
  fallar: (error: unknown) => void;
}

const esperando = new Map<string, Peticion[]>();
const relojes = new Map<string, ReturnType<typeof setTimeout>>();

function enviarTanda(wiki: string): void {
  relojes.delete(wiki);
  const todas = esperando.get(wiki) ?? [];
  const tanda = todas.splice(0, TANDA_MAXIMA);
  if (todas.length) programarTanda(wiki);
  if (!tanda.length) return;

  void turno(() => preguntarLote(wiki, tanda.map((p) => p.lugar))).then(
    (fotos) => tanda.forEach((p, i) => p.resolver(fotos[i])),
    (error) => tanda.forEach((p) => p.fallar(error)),
  );
}

function programarTanda(wiki: string): void {
  if (relojes.has(wiki)) return;
  const lista = esperando.get(wiki) ?? [];
  // Una tanda llena no espera a nadie más.
  const espera = lista.length >= TANDA_MAXIMA ? 0 : ESPERA_TANDA_MS;
  relojes.set(wiki, setTimeout(() => enviarTanda(wiki), espera));
}

/** La foto de un sitio en una Wikipedia, preguntada junto con las de los demás sitios que se piden a la vez. */
function preguntar(wiki: string, lugar: LugarConFoto): Promise<string | null> {
  return new Promise((resolver, fallar) => {
    const lista = esperando.get(wiki) ?? [];
    lista.push({ lugar, resolver, fallar });
    esperando.set(wiki, lista);
    if (lista.length >= TANDA_MAXIMA) {
      clearTimeout(relojes.get(wiki));
      relojes.delete(wiki);
    }
    programarTanda(wiki);
  });
}

export const FotoAutomaticaService = {
  /** Si este sitio puede tener foto automática. */
  aplica(lugar: LugarConFoto): boolean {
    if (lugar.nombre.trim().length < 3) return false;
    return !lugar.category || !SIN_FOTO_AUTOMATICA.includes(lugar.category);
  },

  /** Lo que ya se sabe, sin preguntar: la URL, null si no había, undefined si aún no se ha buscado. */
  conocida(lugar: LugarConFoto): string | null | undefined {
    const entrada = cache()[claveDe(lugar)];
    if (!entrada) return undefined;
    if (entrada.u === null && Date.now() - entrada.t > REINTENTAR_TRAS_MS) return undefined;
    return entrada.u;
  },

  /** Busca la foto, o devuelve la que ya se encontró. Nunca lanza: sin red devuelve null y no guarda nada. */
  buscar(lugar: LugarConFoto): Promise<string | null> {
    if (!this.aplica(lugar)) return Promise.resolve(null);

    const sabida = this.conocida(lugar);
    if (sabida !== undefined) return Promise.resolve(sabida);

    const clave = claveDe(lugar);
    const yaPedida = pendientes.get(clave);
    if (yaPedida) return yaPedida;

    const promesa = (async () => {
      try {
        for (const wiki of WIKIS) {
          const foto = await preguntar(wiki, lugar);
          if (foto) {
            guardar(clave, foto);
            return foto;
          }
        }
        guardar(clave, null);
        return null;
      } catch {
        // Sin conexión o Wikipedia caída: no es un "no hay", así que no se
        // apunta y se volverá a intentar la próxima vez.
        return null;
      } finally {
        pendientes.delete(clave);
      }
    })();
    pendientes.set(clave, promesa);
    return promesa;
  },

  /** Sólo para las pruebas. */
  _olvidar(): void {
    memoria = null;
    pendientes.clear();
    esperando.clear();
    relojes.forEach((reloj) => clearTimeout(reloj));
    relojes.clear();
  },
};
