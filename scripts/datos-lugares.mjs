/**
 * Escribe `public/datos/lugares/<letra>.json`: dónde está cada pueblo y
 * ciudad de las zonas que lleva la app, para que "Proponme un viaje" no tenga
 * que preguntar a Nominatim dónde está "Bilbao" (y para que funcione sin
 * conexión).
 *
 * Sale de GeoNames (poblaciones de más de 500 habitantes), que viene dentro
 * de un paquete de npm, así que funciona sin conexión. Ninguna coordenada se
 * escribe a mano. Los pueblos no se mueven: basta con lanzarlo cuando cambie
 * la zona cubierta (`destinos-cobertura.mjs`).
 *
 * Uso:
 *   npm install --no-save cities-500-structured
 *   node scripts/datos-lugares.mjs
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { DESTINOS_FUERA, RADIO_MAXIMO_M, enZonaPropia, teselasDelCirculo } from "./destinos-cobertura.mjs";

const DATOS = new URL("../node_modules/cities-500-structured/dist/cities500.txt", import.meta.url);
const CARPETA = new URL("../public/datos/lugares/", import.meta.url);

if (!existsSync(DATOS)) {
  console.error("Falta el nomenclátor. Lanza antes:  npm install --no-save cities-500-structured");
  process.exit(1);
}

/** Igual que `normalizarNombre` en la app: sin tildes, en minúsculas y sin espacios de más. */
export function normalizar(texto) {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const LATINO = /^[\p{Script=Latin}\s'’.-]+$/u;

const filas = readFileSync(DATOS, "utf8").split("\n");
const registros = [];
for (const fila of filas) {
  const c = fila.split("\t");
  if (c.length < 15 || c[6] !== "P") continue;
  registros.push({
    nombre: c[1],
    ascii: c[2],
    otros: c[3] ? c[3].split(",") : [],
    lat: Number(c[4]),
    lon: Number(c[5]),
    codigo: c[7],
    pais: c[8],
    poblacion: Number(c[14]) || 0,
  });
}

// Las ciudades de fuera, por su nombre en GeoNames y su país.
const fuera = DESTINOS_FUERA.map(([es, nombre, pais]) => {
  const candidatos = registros.filter((r) => r.pais === pais && (r.nombre === nombre || r.ascii === nombre));
  const mejor = candidatos.sort((a, b) => b.poblacion - a.poblacion)[0];
  if (!mejor) throw new Error(`No encuentro ${nombre} (${pais}) en GeoNames`);
  return { es, lat: mejor.lat, lon: mejor.lon, poblacion: mejor.poblacion };
});
const teselasFuera = new Set(fuera.flatMap((c) => teselasDelCirculo(c.lat, c.lon, RADIO_MAXIMO_M)));

/** nombre normalizado → [lat, lon, población], quedándose con el más poblado. */
const lugares = new Map();
function apuntar(nombre, r) {
  const clave = normalizar(nombre);
  if (clave.length < 2) return;
  const previo = lugares.get(clave);
  if (!previo || previo[2] < r.poblacion) lugares.set(clave, [Number(r.lat.toFixed(4)), Number(r.lon.toFixed(4)), r.poblacion]);
}

for (const r of registros) {
  const propia = enZonaPropia(r.lat, r.lon);
  const deFuera = !propia && teselasFuera.has(`${Math.floor(r.lat)}_${Math.floor(r.lon)}`);
  if (!propia && !deFuera) continue;
  const capital = r.codigo.startsWith("PPLC") || r.codigo.startsWith("PPLA");
  if (r.poblacion < (propia ? 2000 : 15000) && !capital) continue;

  apuntar(r.nombre, r);
  apuntar(r.ascii, r);
  // Los otros nombres sólo en ciudades grandes ("Donostia", "Gasteiz",
  // "Iruña"…): en los pueblos son sobre todo transcripciones a otros
  // alfabetos que nadie va a escribir.
  if (r.poblacion >= 150000) for (const otro of r.otros) if (otro.length <= 30 && LATINO.test(otro)) apuntar(otro, r);
}
for (const c of fuera) apuntar(c.es, c);

/*
 * Un fichero por letra inicial: la app sólo descarga el de la letra que
 * escribes (unos 15 kB), no los 18 000 nombres de golpe.
 */
rmSync(CARPETA, { recursive: true, force: true });
mkdirSync(CARPETA, { recursive: true });
const porLetra = new Map();
for (const [nombre, [lat, lon]] of [...lugares.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const letra = /^[a-z]/.test(nombre) ? nombre[0] : "_";
  if (!porLetra.has(letra)) porLetra.set(letra, {});
  porLetra.get(letra)[nombre] = [lat, lon];
}
for (const [letra, nombres] of porLetra) writeFileSync(new URL(`${letra}.json`, CARPETA), JSON.stringify(nombres));

// Las ciudades de fuera, para que `datos-destinos.mjs` sepa qué cuadrados pedir.
writeFileSync(
  new URL("./destinos-fuera.json", import.meta.url),
  JSON.stringify(fuera.map((c) => ({ nombre: c.es, lat: Number(c.lat.toFixed(4)), lon: Number(c.lon.toFixed(4)) })), null, 1) + "\n",
);
console.log(`${lugares.size} nombres en ${porLetra.size} ficheros, ${fuera.length} ciudades de fuera.`);
