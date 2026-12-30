import { conAfiliado } from "../config/afiliados";
import { codigoAeropuerto } from "../data/aeropuertos";
import { shiftISODate } from "./dates";
import type { ISODate } from "../types";


/**
 * Enlaces de búsqueda a servicios de reserva, con lo que ya sabemos rellenado.
 *
 * Son las mismas direcciones públicas que escribirías tú, con la ciudad y las
 * fechas puestas para ahorrarte teclear. Si hay programa de afiliado
 * configurado (config/afiliados.ts), el enlace sale ya con la comisión.
 */

/** Cuánto quiere gastarse el viajero: acota los hoteles que se le enseñan. */
export type NivelGasto = "ajustado" | "normal" | "capricho";

/** Estrellas de Booking para cada nivel, en su filtro `nflt`. */
const ESTRELLAS: Record<NivelGasto, number[]> = {
  ajustado: [1, 2],
  normal: [3],
  capricho: [4, 5],
};

export function urlBooking(ciudad: string, entrada: ISODate, salida: ISODate, adultos = 2, nivel?: NivelGasto, origen?: string): string {
  const params = new URLSearchParams({
    ss: ciudad,
    checkin: entrada,
    checkout: salida,
    group_adults: String(Math.max(1, adultos)),
    // Sin esto Booking asume una habitación y cero niños, que es lo normal.
    no_rooms: "1",
    group_children: "0",
  });
  if (nivel) {
    params.set("nflt", ESTRELLAS[nivel].map((n) => `class=${n}`).join(";"));
    if (nivel === "ajustado") params.set("order", "price");
  }
  return conAfiliado("booking", `https://www.booking.com/searchresults.html?${params.toString()}`, origen);
}

/** Fecha de Skyscanner: AAMMDD. */
function fechaSkyscanner(fecha: ISODate): string {
  return fecha.slice(2).replaceAll("-", "");
}

/**
 * Skyscanner con la búsqueda ya hecha. Su dirección necesita códigos de
 * aeropuerto: si no conocemos el de alguna de las dos ciudades, devuelve
 * `null` y no se ofrece (queda Google Flights, que entiende cualquier nombre).
 */
export function urlSkyscanner(origen: string, destino: string, ida: ISODate, vuelta: ISODate | undefined, adultos = 1): string | null {
  const desde = codigoAeropuerto(origen);
  const hasta = codigoAeropuerto(destino);
  if (!desde || !hasta || desde === hasta) return null;
  const tramo = [desde, hasta, fechaSkyscanner(ida), vuelta ? fechaSkyscanner(vuelta) : null].filter(Boolean).join("/");
  const params = new URLSearchParams({ adultsv2: String(Math.max(1, adultos)), cabinclass: "economy", rtn: vuelta ? "1" : "0" });
  return conAfiliado("skyscanner", `https://www.skyscanner.es/transport/flights/${tramo}/?${params.toString()}`);
}

/**
 * Búsqueda de vuelos en Google Flights, con origen, destino y fechas.
 *
 * Google Flights entiende la búsqueda escrita (`q`), así que valen nombres de
 * ciudad sin saber el código del aeropuerto: "Madrid" busca en Barajas, y
 * "Bilbao" en Loiu. Sin `vuelta`, es sólo ida.
 */
export function urlVuelos(origen: string, destino: string, ida: ISODate, vuelta?: ISODate, adultos = 1): string {
  const desde = origen.trim() ? ` from ${origen.trim()}` : "";
  const q = `Flights to ${destino.trim()}${desde} on ${ida}${vuelta ? ` through ${vuelta}` : " one way"}`;
  const gente = adultos > 1 ? ` for ${adultos} adults` : "";
  const params = new URLSearchParams({ q: q + gente, hl: "es", curr: "EUR" });
  return conAfiliado("googleVuelos", `https://www.google.com/travel/flights?${params.toString()}`);
}

/**
 * Google Hoteles: la misma comparación de precios que sale al tocar un hotel
 * en Google Maps (Booking, Expedia, la web del propio hotel…), con las fechas.
 */
export function urlGoogleHoteles(busqueda: string, entrada: ISODate, salida: ISODate, adultos = 2): string {
  const params = new URLSearchParams({
    q: busqueda,
    checkin: entrada,
    checkout: salida,
    adults: String(Math.max(1, adultos)),
    hl: "es",
    curr: "EUR",
  });
  return conAfiliado("googleHoteles", `https://www.google.com/travel/search?${params.toString()}`);
}

/** Expedia, otra web para comparar, con destino y fechas. */
export function urlExpedia(busqueda: string, entrada: ISODate, salida: ISODate, adultos = 2, nivel?: NivelGasto): string {
  const params = new URLSearchParams({ destination: busqueda, startDate: entrada, endDate: salida, adults: String(Math.max(1, adultos)) });
  // Con poco presupuesto, lo más barato primero.
  if (nivel === "ajustado") params.set("sort", "PRICE_LOW_TO_HIGH");
  return conAfiliado("expedia", `https://www.expedia.es/Hotel-Search?${params.toString()}`);
}

/** El sitio en Google Maps, que enseña fotos, reseñas y precios del hotel. */
export function urlGoogleMaps(busqueda: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(busqueda)}`;
}

/** El día siguiente en formato ISO. La salida de un hotel es la mañana de después. */
export function diaSiguiente(fecha: ISODate): ISODate {
  // Con el calendario, no pasando por UTC: `toISOString()` devolvía el día
  // equivocado en husos muy adelantados respecto a Greenwich.
  return shiftISODate(fecha, 1);
}
