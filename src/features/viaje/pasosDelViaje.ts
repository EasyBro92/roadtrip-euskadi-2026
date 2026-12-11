import type { ID, Stop, Trip } from "../../types";
import { nochesPorDia, nochesSinAlojamiento } from "../itinerary/alojamiento";

export interface PasosDelViaje {
  sitios: { dias: number; conPlan: number; hecho: boolean; primerDiaVacio: ID | null };
  /** null en un viaje de un día: no hay noche que preparar. */
  hotel: { noches: number; sinHotel: number; hecho: boolean } | null;
  gastos: { gastos: number; hecho: boolean };
}

/** Qué cuenta como "sitio para ver": no el hotel ni dónde dejas el coche. */
function esSitio(s: Stop | undefined): boolean {
  return !!s && s.enabled && s.category !== "hotel" && s.category !== "aparcamiento";
}

/**
 * Lo hecho y lo que falta de un viaje, para la lista de "Prepara tu viaje".
 *
 * Se deduce de lo que ya tiene el viaje; no se guarda nada aparte, así que
 * no hay estado que pueda quedarse desfasado.
 */
export function pasosDelViaje(trip: Pick<Trip, "days" | "budgetEUR">, stopsById: Record<ID, Stop>, numeroDeGastos = 0): PasosDelViaje {
  const conPlan = trip.days.filter((d) => d.stopIds.some((id) => esSitio(stopsById[id])));
  const vacio = trip.days.find((d) => !d.stopIds.some((id) => esSitio(stopsById[id])));

  const noches = nochesPorDia(trip.days, stopsById);
  const sinHotel = nochesSinAlojamiento(noches).length;
  const totalNoches = Math.max(0, trip.days.length - 1);

  return {
    sitios: { dias: trip.days.length, conPlan: conPlan.length, hecho: conPlan.length === trip.days.length, primerDiaVacio: vacio?.id ?? null },
    hotel: totalNoches > 0 ? { noches: totalNoches, sinHotel, hecho: sinHotel === 0 } : null,
    gastos: { gastos: numeroDeGastos, hecho: trip.budgetEUR > 0 || numeroDeGastos > 0 },
  };
}
