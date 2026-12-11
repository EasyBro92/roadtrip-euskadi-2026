import type { ID, ISODate, Trip, TripDay, Vehicle } from "../types";
import { shiftISODate } from "../utils/dates";
import { generateId } from "../utils/id";

/**
 * Vehículo por defecto de un viaje nuevo. Deliberadamente genérico: el Golf
 * concreto es del viaje de Euskadi, no de la app. Se edita luego en Mi coche.
 */
function createDefaultVehicle(): Vehicle {
  const now = new Date().toISOString();
  return {
    id: generateId("vehicle"),
    make: "",
    model: "",
    engine: "",
    plate: undefined,
    color: "",
    fuelType: "diesel",
    tankCapacityLiters: 50,
    averageConsumptionL100km: 6,
    odometerStartKm: 0,
    odometerEndKm: undefined,
    createdAt: now,
    updatedAt: now,
  };
}

function createDays(startDate: ISODate, dayCount: number, city?: string): TripDay[] {
  return Array.from({ length: dayCount }, (_, index) => ({
    id: generateId("day"),
    index,
    date: shiftISODate(startDate, index),
    title: `Día ${index + 1}`,
    // Con el destino apuntado en cada día, "Añadir hotel" y "Buscar vuelo"
    // buscan en esa ciudad. Sin él buscaban por el nombre del viaje
    // ("Escapada a Santander") o por la primera parada ("Guggenheim").
    ...(city ? { city } : {}),
    stopIds: [],
    isOverloaded: false,
    rainModeActive: false,
    notes: "",
  }));
}

export interface NewTripInput {
  name: string;
  startDate: ISODate;
  dayCount: number;
  budgetEUR?: number;
  /** A dónde se va: se apunta como ciudad de cada día. */
  destino?: string;
  /** Cuántos viajan (1 por defecto). */
  viajeros?: number;
}

const COLORES_VIAJEROS = ["#2563EB", "#E11D48", "#059669", "#D97706", "#7C3AED", "#0891B2", "#DB2777", "#65A30D"];

/**
 * Viaje vacío listo para llenar: días creados y sin paradas. Se usa al crear
 * un viaje desde cero; copiar una ruta del catálogo parte de este mismo
 * esqueleto y luego le añade las paradas.
 */
export function createEmptyTrip({ name, startDate, dayCount, budgetEUR = 0, destino, viajeros = 1 }: NewTripInput): Trip {
  const now = new Date().toISOString();
  const days = createDays(startDate, Math.max(1, dayCount), destino?.trim() || undefined);
  const cuantos = Math.min(12, Math.max(1, Math.round(viajeros) || 1));
  const vehicle = createDefaultVehicle();
  const endDate = days[days.length - 1].date;

  return {
    id: generateId("trip"),
    name: name.trim() || destino?.trim() || "Viaje sin nombre",
    startDate,
    endDate,
    travelers: Array.from({ length: cuantos }, (_, i) => ({
      id: generateId("traveler"),
      name: `Viajero ${i + 1}`,
      color: COLORES_VIAJEROS[i % COLORES_VIAJEROS.length],
    })),
    vehicleId: vehicle.id,
    vehicle,
    days,
    returnTrip: {
      id: generateId("return"),
      label: "no-stop",
      date: shiftISODate(endDate, 1),
      intermediateStopIds: [] as ID[],
      chosenAlternativeId: undefined,
      alternatives: [],
    },
    budgetEUR,
    settings: {
      editLockMode: "none",
      pinHash: undefined,
      gamificationEnabled: true,
      rainModeGlobal: false,
      drivingModeEnabled: false,
      skipWelcomeScreen: false,
    },
    currentDayId: days[0]?.id ?? null,
    currentStopId: null,
    createdAt: now,
    updatedAt: now,
  };
}
