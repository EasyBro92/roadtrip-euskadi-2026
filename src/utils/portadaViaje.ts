import { DESTINOS_INSPIRACION } from "../data/inspiracion";
import { FOTOS_DESTINOS } from "../data/fotosDestinos";
import type { Coordinates, ID, Stop } from "../types";
import type { TripDay } from "../types/route";
import { haversineDistanceMeters } from "./geo";

/**
 * Que un viaje o un destino nunca se vea sin foto.
 *
 * Orden: la mejor foto de sus paradas; si no hay, la foto fija del destino
 * conocido más cercano (las 59 de «No sé a dónde ir»); y si tampoco, un
 * fondo de color propio de ese sitio (`fondoSinFoto`), distinto para cada
 * uno, en vez del mismo degradado azul en todas las tarjetas.
 */

const RADIO_DESTINO_M = 45_000;

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(",")[0]
    .trim();
}

const POR_NOMBRE = new Map(DESTINOS_INSPIRACION.map((d) => [normalizar(d.nombre), d]));
// Nombres con los que la gente escribe los mismos sitios.
const ALIAS: Record<string, string> = {
  donostia: "san sebastian",
  "san sebastian-donostia": "san sebastian",
  porto: "oporto",
  lisbon: "lisboa",
  paris: "paris",
  rome: "roma",
  london: "londres",
  "new york": "nueva york",
  tokyo: "tokio",
  "palma de mallorca": "palma",
  "mexico city": "ciudad de mexico",
  "cdmx": "ciudad de mexico",
  reykjavik: "reikiavik",
  amsterdam: "amsterdam",
  istanbul: "estambul",
  venezia: "venecia",
  firenze: "florencia",
  nice: "niza",
  brugge: "brujas",
  bruges: "brujas",
  wien: "viena",
  vienna: "viena",
  praha: "praga",
  prague: "praga",
  edinburgh: "edimburgo",
  dublin: "dublin",
  berlin: "berlin",
  athens: "atenas",
};

/** La foto fija de un destino conocido, por nombre o por cercanía. */
export function fotoDeDestinoConocido(nombre?: string, cerca?: Coordinates[]): string | undefined {
  if (nombre) {
    const n = normalizar(nombre);
    const d = POR_NOMBRE.get(ALIAS[n] ?? n);
    if (d) return FOTOS_DESTINOS[d.nombre];
  }
  for (const punto of cerca ?? []) {
    let mejor: { nombre: string; m: number } | null = null;
    for (const d of DESTINOS_INSPIRACION) {
      const m = haversineDistanceMeters(punto, d.coordinates);
      if (m < RADIO_DESTINO_M && (!mejor || m < mejor.m)) mejor = { nombre: d.nombre, m };
    }
    if (mejor) return FOTOS_DESTINOS[mejor.nombre];
  }
  return undefined;
}

/** Portada de un viaje: su mejor foto, o la del destino si no tiene ninguna. */
export function portadaDelViaje(days: TripDay[], stopsById: Record<ID, Stop>): string | undefined {
  const mejor = Object.values(stopsById)
    .filter((s) => s.heroImage && s.enabled)
    .sort((a, b) => b.photographyRating - a.photographyRating)[0];
  if (mejor?.heroImage) return mejor.heroImage;

  for (const dia of days) {
    const foto = fotoDeDestinoConocido(dia.city);
    if (foto) return foto;
  }
  const puntos = days
    .flatMap((d) => d.stopIds.map((id) => stopsById[id]))
    .filter((s): s is Stop => Boolean(s?.enabled))
    .map((s) => s.coordinates)
    .slice(0, 12);
  return fotoDeDestinoConocido(undefined, puntos);
}

/**
 * Paletas de atardecer, mar, bosque… Se elige una por el nombre del sitio,
 * así que el mismo sitio sale siempre igual y dos sitios distintos casi
 * nunca coinciden.
 */
const PALETAS: [string, string, string][] = [
  ["#ff9a5a", "#e8476a", "#5b2a86"], // atardecer
  ["#38bdf8", "#1d6fd6", "#0c3866"], // mar
  ["#5eead4", "#0f9f8f", "#0b4f4a"], // costa
  ["#a3e635", "#3f9b4b", "#14532d"], // bosque
  ["#fcd34d", "#f08a24", "#9a3412"], // tierra
  ["#f9a8d4", "#c0569a", "#581c87"], // lavanda
  ["#93c5fd", "#6366f1", "#312e81"], // noche
  ["#fdba74", "#e76f51", "#264653"], // terracota
];

function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Un fondo con color propio para un sitio sin foto. */
export function fondoSinFoto(semilla: string): string {
  const h = hash(normalizar(semilla || "viaje"));
  const [a, b, c] = PALETAS[h % PALETAS.length];
  const x = 20 + (h >> 4) % 60;
  return [
    `radial-gradient(circle at ${x}% 18%, ${a} 0%, transparent 55%)`,
    `radial-gradient(circle at ${100 - x}% 110%, ${c} 0%, transparent 60%)`,
    `linear-gradient(150deg, ${b} 0%, ${c} 100%)`,
  ].join(", ");
}
