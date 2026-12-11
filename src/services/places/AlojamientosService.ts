import type { Coordinates } from "../../types";
import { haversineDistanceMeters } from "../../utils/geo";
import { esUrlSegura } from "../../utils/openExternal";

/**
 * Alojamientos reales cerca de un punto, sacados de OpenStreetMap.
 *
 * Sin clave ni acuerdo con nadie: la misma API pública de Overpass que usa el
 * resto de la app. No se reserva nada aquí dentro; cada alojamiento lleva su
 * web oficial cuando OpenStreetMap la conoce, y si no, la pantalla ofrece la
 * búsqueda de Booking con su nombre y las fechas de esa noche.
 */

export type TipoAlojamiento = "hotel" | "hostal" | "albergue" | "apartamento" | "casa-rural" | "camping" | "motel";

export interface Alojamiento {
  id: string;
  nombre: string;
  tipo: TipoAlojamiento;
  coordinates: Coordinates;
  distanciaMetros: number;
  /** 1 a 5, o nada si OpenStreetMap no lo dice. */
  estrellas?: number;
  /** Web oficial, ya comprobada: siempre http(s) absoluta. */
  web?: string;
  telefono?: string;
  /** "Calle Mayor 3, Bilbao", si OpenStreetMap la tiene. */
  direccion?: string;
}

export const ETIQUETA_TIPO: Record<TipoAlojamiento, string> = {
  hotel: "Hotel",
  hostal: "Hostal",
  albergue: "Albergue",
  apartamento: "Apartamento",
  "casa-rural": "Casa rural",
  camping: "Camping",
  motel: "Motel",
};

/** Valores de `tourism` que cuentan como sitio donde dormir. */
const TURISMO: Record<string, TipoAlojamiento> = {
  hotel: "hotel",
  guest_house: "hostal",
  hostel: "albergue",
  apartment: "apartamento",
  chalet: "casa-rural",
  camp_site: "camping",
  caravan_site: "camping",
  motel: "motel",
};

interface ElementoOverpass {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * Hoteles, hostales, albergues… alrededor del punto. `nwr` porque muchos
 * hoteles están dibujados como edificio (way) y no como punto: con sólo
 * `node` se perdían la mitad.
 */
export function consultaAlojamientos(centro: Coordinates, radioMetros: number): string {
  const valores = Object.keys(TURISMO).join("|");
  return `[out:json][timeout:20];nwr["tourism"~"^(${valores})$"]["name"](around:${radioMetros},${centro.latitude},${centro.longitude});out center tags 80;`;
}

/**
 * La web tal como viene de OpenStreetMap, arreglada si se puede.
 *
 * Mucha gente apunta "www.hotel.com" sin esquema; eso se completa con https.
 * Cualquier otra cosa rara —`javascript:`, texto suelto— se descarta: la
 * etiqueta la puede editar cualquiera.
 */
export function limpiarWeb(valor?: string): string | undefined {
  if (!valor) return undefined;
  const primera = valor.split(";")[0].trim();
  if (!primera) return undefined;
  const conEsquema = /^[a-z][a-z0-9+.-]*:/i.test(primera) ? primera : `https://${primera}`;
  if (!esUrlSegura(conEsquema)) return undefined;
  const protocolo = new URL(conEsquema).protocol;
  return protocolo === "http:" || protocolo === "https:" ? conEsquema : undefined;
}

function leerEstrellas(valor?: string): number | undefined {
  const n = Number.parseInt(valor ?? "", 10);
  return n >= 1 && n <= 5 ? n : undefined;
}

function leerDireccion(tags: Record<string, string>): string | undefined {
  const calle = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
  const texto = [calle, tags["addr:city"]].filter(Boolean).join(", ");
  return texto || undefined;
}

/** Un elemento de Overpass convertido en alojamiento, o null si no sirve. */
export function leerAlojamiento(el: ElementoOverpass, centro: Coordinates): Alojamiento | null {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  const tags = el.tags ?? {};
  const tipoBase = TURISMO[tags.tourism ?? ""];
  if (lat == null || lon == null || !tags.name || !tipoBase) return null;
  // En España las pensiones y hostales suelen estar como hotel con un nombre
  // que lo dice; "guest_house=farmstay" o "rural" son casas rurales.
  const tipo: TipoAlojamiento =
    tipoBase === "hostal" && /rural|farm/i.test(tags.guest_house ?? "") ? "casa-rural" : tipoBase;
  const coordinates = { latitude: lat, longitude: lon };
  return {
    id: `${el.type}/${el.id}`,
    nombre: tags.name,
    tipo,
    coordinates,
    distanciaMetros: haversineDistanceMeters(centro, coordinates),
    estrellas: leerEstrellas(tags.stars),
    web: limpiarWeb(tags.website ?? tags["contact:website"] ?? tags.url),
    telefono: tags.phone ?? tags["contact:phone"],
    direccion: leerDireccion(tags),
  };
}

const SERVIDORES = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const ESPERA_MAXIMA_MS = 15000;

/**
 * Caché de la sesión. Los hoteles no cambian en una tarde y lo normal es abrir
 * y cerrar la misma noche varias veces.
 */
const cache = new Map<string, Alojamiento[]>();

export function olvidarAlojamientos(): void {
  cache.clear();
}

export const AlojamientosService = {
  /**
   * Los alojamientos a menos de `radioMetros`, los más cercanos primero.
   * Lanza un error explicado si ningún servidor responde: nunca se inventan.
   */
  async buscar(centro: Coordinates, radioMetros = 3000): Promise<Alojamiento[]> {
    const clave = `${centro.latitude.toFixed(3)},${centro.longitude.toFixed(3)}:${radioMetros}`;
    const guardado = cache.get(clave);
    if (guardado) return guardado;

    const consulta = consultaAlojamientos(centro, radioMetros);
    for (const servidor of SERVIDORES) {
      try {
        const res = await fetch(servidor, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(consulta)}`,
          signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
        });
        if (!res.ok) continue;
        const datos: { elements?: ElementoOverpass[] } = await res.json();
        const vistos = new Set<string>();
        const lista = (datos.elements ?? [])
          .map((el) => leerAlojamiento(el, centro))
          .filter((a): a is Alojamiento => a !== null)
          // El mismo hotel a veces está como punto y como edificio.
          .filter((a) => {
            const k = `${a.nombre.toLowerCase()}@${a.coordinates.latitude.toFixed(2)},${a.coordinates.longitude.toFixed(2)}`;
            if (vistos.has(k)) return false;
            vistos.add(k);
            return true;
          })
          .sort((a, b) => a.distanciaMetros - b.distanciaMetros)
          .slice(0, 30);
        cache.set(clave, lista);
        return lista;
      } catch {
        // Sin conexión o se pasó de tiempo: se prueba el siguiente.
      }
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("Sin conexión. Los hoteles se buscan en OpenStreetMap cuando vuelva la cobertura.");
    }
    throw new Error("OpenStreetMap no responde ahora mismo. Vuelve a intentarlo en un minuto.");
  },
};
