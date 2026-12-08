/**
 * Prepara los sitios que usa "Proponme un viaje" para que vayan dentro de la
 * app y no haya que esperar a OpenStreetMap ni a Wikidata al generar.
 *
 * Escribe en `public/datos/destinos/`:
 *  - `<lat>_<lon>.json`: los sitios de cada cuadrado de 1° (ver
 *    `destinos-cobertura.mjs`), con lo conocidos que son y su foto.
 *  - `indice.json`: qué cuadrados hay y cuándo se prepararon. Un cuadrado que
 *    no está en el índice la app lo pide a internet como siempre.
 *
 * Lo lanza GitHub cada noche (`.github/workflows/datos-destinos.yml`), y en
 * cada vuelta renueva los cuadrados que tienen una semana o más, empezando por
 * los más antiguos, hasta que se le acaba el tiempo (`TIEMPO_MAX_MIN`).
 * Se puede lanzar a mano desde cualquier ordenador con internet:
 *   node scripts/datos-destinos.mjs              # todo (media hora larga)
 *   node scripts/datos-destinos.mjs 43_-3 43_-2  # sólo esos cuadrados
 *
 * Si un servidor falla, el cuadrado se queda con lo que tenía de la semana
 * anterior: nunca se borra nada por un fallo de red.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { INTERESES, teselasCubiertas } from "./destinos-cobertura.mjs";

const CARPETA = new URL("../public/datos/destinos/", import.meta.url);
const FUERA = JSON.parse(readFileSync(new URL("./destinos-fuera.json", import.meta.url), "utf8"));

/** Los servidores públicos piden identificarse con algo con lo que contactar. */
const AGENTE = "EasyTravelDatos/1.0 (+https://github.com/EasyBro92/roadtrip-euskadi-2026)";
/*
 * Tres instalaciones públicas con los mismos datos, una detrás de otra. En la
 * primera carga una de ellas pasó horas contestando "runtime error: open64"
 * a todo, y con sólo dos se perdían más de la mitad de las zonas.
 */
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const WDQS = "https://query.wikidata.org/sparql";
const COMMONS = "https://commons.wikimedia.org/w/api.php";

/** Como mucho tantos sitios de cada interés por cuadrado, los más conocidos. */
const TOPE_POR_INTERES = 400;
/** Igual que en `FotoAutomaticaService`: escudos, banderas y mapas no son fotos. */
const NO_ES_FOTO = ["bandera", "flag", "escudo", "coat_of_arms", "blason", "escut", "wappen", "stemma", "logo", "locator", "location_map", "mapa_", "_map", ".svg"];
/*
 * Commons sirve ahora las miniaturas desde thumb.wikimedia.org (y antes desde
 * upload.wikimedia.org). Se guarda sin el principio, que se repite en todas:
 * "~" quiere decir el de thumb, nada el de upload. Igual que en la app.
 */
const PREFIJO_FOTO = "https://upload.wikimedia.org/wikipedia/commons/thumb/";
const PREFIJO_THUMB = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Una petición con reintentos: estos servidores son donados y van a rachas. */
async function pedir(url, opciones, intentos = 4) {
  for (let i = 0; i < intentos; i++) {
    try {
      const res = await fetch(url, { ...opciones, headers: { "User-Agent": AGENTE, ...opciones?.headers }, signal: AbortSignal.timeout(200_000) });
      if (res.ok) {
        const texto = await res.text();
        try {
          return JSON.parse(texto);
        } catch {
          // Overpass contesta 200 con una página de error cuando se pasa de
          // tiempo o va saturado: se cuenta como "ocupado" y se reintenta.
          const motivo = texto.match(/runtime error:[^<]*/)?.[0] ?? texto.slice(0, 80);
          throw new Error(motivo.trim());
        }
      }
      // 429 y 5xx: el servidor está ocupado, se espera y se repite.
      if (res.status !== 429 && res.status < 500) throw new Error(`${res.status} en ${url}`);
    } catch (e) {
      if (i === intentos - 1) throw e;
    }
    await esperar(5000 * 2 ** i);
  }
  throw new Error(`Sin respuesta de ${url}`);
}

function consultaTesela(clave) {
  const [lat, lon] = clave.split("_").map(Number);
  const caja = `(${lat},${lon},${lat + 1},${lon + 1})`;
  const partes = INTERESES.flatMap((i) => {
    const filtro = i.exacto ? `["${i.clave}"="${i.valores}"]` : `["${i.clave}"~"^(${i.valores})$"]`;
    return [`nwr${filtro}["wikidata"]["name"]${caja};`];
  });
  // Un `timeout` corto: Overpass reparte el turno según lo que se declara, y
  // con 180 cada cuadrado, aunque fuera mar, se quedaba un minuto en cola.
  return `[out:json][timeout:90];(${partes.join("")});out center tags;`;
}

async function pedirOverpass(consulta) {
  const errores = [];
  for (const servidor of OVERPASS) {
    try {
      return await pedir(servidor, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `data=${encodeURIComponent(consulta)}` }, 2);
    } catch (e) {
      errores.push(`${new URL(servidor).host}: ${e.message}`);
    }
  }
  throw new Error(errores.join(" | "));
}

/** Las letras de los intereses a los que pertenece un sitio ("cm", "g"…). */
function letrasDe(tags) {
  return INTERESES.filter((i) => tags[i.clave] && new RegExp(`^(${i.valores})$`).test(tags[i.clave]))
    .map((i) => i.letra)
    .join("");
}

/** En cuántos idiomas tiene artículo cada sitio y su imagen principal, de 300 en 300. */
async function datosWikidata(ids) {
  const salida = new Map();
  for (let i = 0; i < ids.length; i += 300) {
    const bloque = ids.slice(i, i + 300);
    const consulta = `SELECT ?item ?links ?img WHERE { VALUES ?item { ${bloque.map((id) => `wd:${id}`).join(" ")} } ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P18 ?img } }`;
    try {
      const datos = await pedir(WDQS, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" },
        body: `query=${encodeURIComponent(consulta)}`,
      });
      for (const fila of datos.results.bindings) {
        const id = fila.item.value.split("/").pop();
        if (salida.has(id)) continue;
        const archivo = fila.img ? decodeURIComponent(fila.img.value.split("/Special:FilePath/").pop()) : undefined;
        salida.set(id, { r: Number(fila.links.value), archivo });
      }
    } catch (e) {
      console.warn(`  Wikidata falló en un bloque (${e.message}); se usa lo de la semana pasada.`);
    }
    await esperar(1000);
  }
  return salida;
}

/**
 * La miniatura de 500 px (uno de los tamaños fijos de Commons) de cada imagen, preguntando a Commons de 50 en 50:
 * así una imagen más pequeña que eso devuelve su tamaño real y no un error.
 */
async function miniaturas(archivos) {
  const salida = new Map();
  for (let i = 0; i < archivos.length; i += 50) {
    const bloque = archivos.slice(i, i + 50);
    const url = `${COMMONS}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url&iiurlwidth=500&titles=${encodeURIComponent(bloque.map((a) => `File:${a}`).join("|"))}`;
    try {
      const datos = await pedir(url, {});
      const normal = new Map((datos.query?.normalized ?? []).map((n) => [n.to, n.from]));
      for (const pagina of datos.query?.pages ?? []) {
        const miniatura = pagina.imageinfo?.[0]?.thumburl;
        if (!miniatura) continue;
        const pedido = (normal.get(pagina.title) ?? pagina.title).replace(/^File:/, "");
        salida.set(pedido, miniatura);
      }
    } catch (e) {
      console.warn(`  Commons falló en un bloque (${e.message}).`);
    }
    await esperar(300);
  }
  return salida;
}

/** La URL sin el principio, que es igual en casi todas, ni la coletilla `?utm_…` que añade Commons. */
export function acortarFoto(url) {
  const limpia = url.split("?")[0];
  if (limpia.startsWith(PREFIJO_FOTO)) return limpia.slice(PREFIJO_FOTO.length);
  if (limpia.startsWith(PREFIJO_THUMB)) return `~${limpia.slice(PREFIJO_THUMB.length)}`;
  return limpia;
}

function leerJson(nombre) {
  const ruta = new URL(nombre, CARPETA);
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, "utf8")) : null;
}

async function prepararTesela(clave) {
  const datos = await pedirOverpass(consultaTesela(clave));
  const vistos = new Set();
  const sitios = [];
  for (const el of datos.elements ?? []) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const id = tags.wikidata?.split(";")[0].trim();
    const letras = letrasDe(tags);
    if (!tags.name || lat == null || lon == null || !id || !/^Q\d+$/.test(id) || !letras) continue;
    // El mismo sitio sale a veces como nodo y como edificio.
    if (vistos.has(id)) continue;
    vistos.add(id);
    // El nombre en castellano si lo tiene: en Euskadi o Cataluña `name` suele
    // ir en la lengua local ("Bilboko Guggenheim museoa").
    sitios.push({ id, nombre: tags["name:es"] || tags.name, lat, lon, letras });
  }
  if (sitios.length === 0) return [];

  // Lo de la semana pasada, por si Wikidata o Commons fallan ahora.
  const anterior = new Map((leerJson(`${clave}.json`)?.s ?? []).map((s) => [s[0], s]));

  const wiki = await datosWikidata(sitios.map((s) => s.id));
  const archivos = [...new Set([...wiki.values()].map((w) => w.archivo).filter((a) => a && !NO_ES_FOTO.some((p) => a.toLowerCase().includes(p))))];
  const fotos = await miniaturas(archivos);

  for (const s of sitios) {
    const w = wiki.get(s.id);
    const previo = anterior.get(s.id);
    s.r = w?.r ?? previo?.[5] ?? 0;
    const foto = w?.archivo ? fotos.get(w.archivo) : undefined;
    s.foto = foto ? acortarFoto(foto) : w ? undefined : previo?.[6];
  }

  // Los más conocidos de cada interés; un sitio entra si lo está en alguno.
  const quedan = new Set();
  for (const { letra } of INTERESES) {
    sitios
      .filter((s) => s.letras.includes(letra))
      .sort((a, b) => b.r - a.r)
      .slice(0, TOPE_POR_INTERES)
      .forEach((s) => quedan.add(s));
  }
  return [...quedan]
    .sort((a, b) => b.r - a.r)
    .map((s) => {
      const fila = [s.id, s.nombre, Number(s.lat.toFixed(5)), Number(s.lon.toFixed(5)), s.letras, s.r];
      if (s.foto) fila.push(s.foto);
      return fila;
    });
}

/**
 * Comprueba que el fichero nuevo tiene sentido antes de sustituir al viejo:
 * si un cuadrado que tenía 500 sitios vuelve con 20, lo normal es que el
 * servidor haya cortado la respuesta, no que hayan cerrado 480 museos.
 */
function pareceCompleto(nuevos, viejos) {
  return viejos == null || viejos < 30 || nuevos >= viejos * 0.6;
}

async function main() {
  mkdirSync(CARPETA, { recursive: true });
  const todas = teselasCubiertas(FUERA);
  const pedidas = process.argv.slice(2);
  const indice = leerJson("indice.json") ?? { v: 1, teselas: {} };
  // Primero las que no se han preparado nunca y luego las más antiguas: si se
  // acaba el tiempo, la próxima vez se sigue por donde se quedó.
  // Se lanza cada día, pero cada cuadrado sólo se renueva una vez por semana:
  // así el trabajo se reparte en varias noches cortas en vez de una larguísima.
  const hoy = Date.now();
  const toca = (c) => !indice.teselas[c]?.f || hoy - Date.parse(indice.teselas[c].f) >= 6.5 * 24 * 3600 * 1000;
  const claves = (pedidas.length > 0 ? pedidas : todas.filter(toca)).sort((a, b) => (indice.teselas[a]?.f ?? "").localeCompare(indice.teselas[b]?.f ?? ""));
  const limite = Number(process.env.TIEMPO_MAX_MIN || 0) * 60_000;
  const inicio = Date.now();
  let fallos = 0;
  let cambiadas = 0;
  let hechas = 0;

  const guardarIndice = () => {
    indice.generado = new Date().toISOString();
    indice.teselas = Object.fromEntries(Object.entries(indice.teselas).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(new URL("indice.json", CARPETA), JSON.stringify(indice));
  };

  for (const [n, clave] of claves.entries()) {
    if (limite && Date.now() - inicio > limite) {
      console.log(`Se acabó el tiempo: quedan ${claves.length - n} cuadrados para la próxima vez.`);
      break;
    }
    hechas++;
    try {
      const sitios = await prepararTesela(clave);
      const antes = indice.teselas[clave]?.n;
      if (!pareceCompleto(sitios.length, antes)) {
        console.warn(`${clave}: ${sitios.length} sitios frente a ${antes} de antes; se deja el anterior.`);
        fallos++;
        continue;
      }
      const contenido = JSON.stringify({ v: 1, t: clave, s: sitios });
      const huella = createHash("sha1").update(contenido).digest("hex").slice(0, 10);
      if (sitios.length > 0) writeFileSync(new URL(`${clave}.json`, CARPETA), contenido);
      if (indice.teselas[clave]?.h !== huella) cambiadas++;
      // `h` cambia con el contenido: la app lo usa para no servir un cuadrado viejo de su caché.
      indice.teselas[clave] = { n: sitios.length, h: huella, f: new Date().toISOString().slice(0, 10) };
      console.log(`[${n + 1}/${claves.length}] ${clave}: ${sitios.length} sitios`);
    } catch (e) {
      fallos++;
      console.warn(`[${n + 1}/${claves.length}] ${clave}: falló (${e.message}); se deja lo anterior.`);
    }
    // Cada diez, por si el proceso se corta de golpe.
    if (hechas % 10 === 0) guardarIndice();
    await esperar(2000);
  }

  guardarIndice();
  console.log(`Hecho: ${cambiadas} cuadrados cambiados, ${fallos} fallos de ${hechas}.`);
  // Si falla más de la mitad, algo va mal de verdad y el aviso de GitHub ayuda a enterarse.
  if (fallos > hechas / 2) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
