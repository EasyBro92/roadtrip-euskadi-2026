import { shiftISODate } from "./dates";
import type { ISODate } from "../types";

/**
 * Enlaces de búsqueda a servicios de reserva, con lo que ya sabemos rellenado.
 *
 * No hay acuerdo ni comisión: son las mismas direcciones públicas que
 * escribirías tú, con la ciudad y las fechas puestas para ahorrarte teclear.
 * El hueco de afiliado está preparado — `AFILIADO` — para el día que te des
 * de alta en algún programa; hasta entonces va vacío y no se añade nada.
 *
 * Si algún día se rellena y la app se publica, hay que avisar al usuario de
 * que son enlaces de afiliado: en España es obligatorio.
 */
const AFILIADO = {
  booking: "",
  skyscanner: "",
};

export function urlBooking(ciudad: string, entrada: ISODate, salida: ISODate, adultos = 2): string {
  const params = new URLSearchParams({
    ss: ciudad,
    checkin: entrada,
    checkout: salida,
    group_adults: String(Math.max(1, adultos)),
    // Sin esto Booking asume una habitación y cero niños, que es lo normal.
    no_rooms: "1",
    group_children: "0",
  });
  if (AFILIADO.booking) params.set("aid", AFILIADO.booking);
  return `https://www.booking.com/searchresults.html?${params.toString()}`;
}

export function urlSkyscanner(destino: string, fecha: ISODate): string {
  const params = new URLSearchParams({ adults: "1", departure_date: fecha, search: destino });
  if (AFILIADO.skyscanner) params.set("associateid", AFILIADO.skyscanner);
  return `https://www.skyscanner.es/transport/flights/?${params.toString()}`;
}

/**
 * Búsqueda de vuelos en Google Flights, con origen, destino y fechas.
 *
 * Google Flights entiende la búsqueda escrita (`q`), así que valen nombres de
 * ciudad sin saber el código del aeropuerto: "Madrid" busca en Barajas, y
 * "Bilbao" en Loiu. Sin `vuelta`, es sólo ida.
 */
export function urlVuelos(origen: string, destino: string, ida: ISODate, vuelta?: ISODate): string {
  const desde = origen.trim() ? ` from ${origen.trim()}` : "";
  const q = `Flights to ${destino.trim()}${desde} on ${ida}${vuelta ? ` through ${vuelta}` : " one way"}`;
  const params = new URLSearchParams({ q, hl: "es", curr: "EUR" });
  return `https://www.google.com/travel/flights?${params.toString()}`;
}

/** El día siguiente en formato ISO. La salida de un hotel es la mañana de después. */
export function diaSiguiente(fecha: ISODate): ISODate {
  // Con el calendario, no pasando por UTC: `toISOString()` devolvía el día
  // equivocado en husos muy adelantados respecto a Greenwich.
  return shiftISODate(fecha, 1);
}
