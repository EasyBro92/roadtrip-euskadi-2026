/**
 * Qué zonas lleva la app ya preparadas para "Proponme un viaje".
 *
 * El mapa se parte en cuadrados de 1° × 1° (unos 110 × 85 km en España),
 * que se llaman por su esquina de abajo a la izquierda: "43_-3" va de 43° a
 * 44° de latitud y de -3° a -2° de longitud, y cubre Bilbao y Vitoria. Cada
 * cuadrado es un fichero aparte, y la app sólo descarga los que necesita.
 *
 * Lo comparten dos scripts:
 *  - `datos-lugares.mjs` (sin conexión) escribe los nombres de pueblos y
 *    ciudades con sus coordenadas, para no tener que preguntar dónde está
 *    "Bilbao" cada vez.
 *  - `datos-destinos.mjs` (con conexión, lo lanza GitHub cada semana) pide a
 *    OpenStreetMap y Wikidata los sitios de cada cuadrado.
 */

/** España, Portugal, Andorra y el sur de Francia hasta Burdeos por abajo. */
const PENINSULA = { lat: [36, 43], lon: [-10, 4] };
const CANARIAS = { lat: [27, 29], lon: [-19, -14] };

/**
 * Destinos de fuera con su nombre en castellano, y cómo los llama GeoNames
 * (el nomenclátor de donde salen las coordenadas: aquí no se escribe ninguna
 * a mano).
 */
export const DESTINOS_FUERA = [
  ["París", "Paris", "FR"],
  ["Londres", "London", "GB"],
  ["Roma", "Rome", "IT"],
  ["Ámsterdam", "Amsterdam", "NL"],
  ["Berlín", "Berlin", "DE"],
  ["Praga", "Prague", "CZ"],
  ["Viena", "Vienna", "AT"],
  ["Budapest", "Budapest", "HU"],
  ["Florencia", "Florence", "IT"],
  ["Venecia", "Venice", "IT"],
  ["Milán", "Milan", "IT"],
  ["Nápoles", "Naples", "IT"],
  ["Atenas", "Athens", "GR"],
  ["Dublín", "Dublin", "IE"],
  ["Edimburgo", "Edinburgh", "GB"],
  ["Bruselas", "Brussels", "BE"],
  ["Brujas", "Brugge", "BE"],
  ["Múnich", "Munich", "DE"],
  ["Burdeos", "Bordeaux", "FR"],
  ["Niza", "Nice", "FR"],
  ["Lyon", "Lyon", "FR"],
  ["Copenhague", "Copenhagen", "DK"],
  ["Estocolmo", "Stockholm", "SE"],
  ["Cracovia", "Kraków", "PL"],
  ["Zúrich", "Zürich", "CH"],
  ["Ginebra", "Genève", "CH"],
  ["Marrakech", "Marrakesh", "MA"],
  ["Estambul", "Istanbul", "TR"],
  ["Oporto", "Porto", "PT"],
  ["Lisboa", "Lisbon", "PT"],
];

/** El radio más grande que usa el generador (en coche), en metros. */
export const RADIO_MAXIMO_M = 20000;

export function claveTesela(lat, lon) {
  return `${Math.floor(lat)}_${Math.floor(lon)}`;
}

/** Los cuadrados que toca un círculo. Igual que en la app. */
export function teselasDelCirculo(lat, lon, radioM) {
  const dLat = radioM / 111320;
  const dLon = radioM / (111320 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
  const claves = new Set();
  for (let a = Math.floor(lat - dLat); a <= Math.floor(lat + dLat); a++) {
    for (let o = Math.floor(lon - dLon); o <= Math.floor(lon + dLon); o++) claves.add(`${a}_${o}`);
  }
  return [...claves];
}

function rejilla({ lat, lon }) {
  const claves = [];
  for (let a = lat[0]; a <= lat[1]; a++) for (let o = lon[0]; o <= lon[1]; o++) claves.push(`${a}_${o}`);
  return claves;
}

/**
 * Todos los cuadrados cubiertos. Los de fuera necesitan las coordenadas de
 * cada ciudad, que da `datos-lugares.mjs` en `lugares.json`.
 */
export function teselasCubiertas(ciudadesFuera) {
  const claves = new Set([...rejilla(PENINSULA), ...rejilla(CANARIAS)]);
  for (const { lat, lon } of ciudadesFuera) for (const c of teselasDelCirculo(lat, lon, RADIO_MAXIMO_M)) claves.add(c);
  return [...claves].sort();
}

/** Si un sitio de GeoNames cae en la península o en Canarias. */
export function enZonaPropia(lat, lon) {
  return [PENINSULA, CANARIAS].some((z) => lat >= z.lat[0] && lat < z.lat[1] + 1 && lon >= z.lon[0] && lon < z.lon[1] + 1);
}

/**
 * Los intereses del generador, con las mismas etiquetas de OpenStreetMap que
 * `FILTROS` en `src/services/generator/ItineraryGeneratorService.ts`. Si se
 * cambia uno hay que cambiar el otro. La letra es como se guarda en los
 * ficheros, para que ocupen menos.
 */
export const INTERESES = [
  { letra: "c", interes: "cultura", clave: "tourism", valores: "museum|gallery" },
  { letra: "m", interes: "monumentos", clave: "historic", valores: "castle|monument|memorial|ruins|city_gate" },
  { letra: "g", interes: "gastronomia", clave: "amenity", valores: "restaurant|cafe|bar" },
  { letra: "n", interes: "naturaleza", clave: "leisure", valores: "park|nature_reserve" },
  { letra: "p", interes: "playa", clave: "natural", valores: "beach", exacto: true },
  { letra: "o", interes: "ocio", clave: "tourism", valores: "viewpoint|theme_park" },
];
