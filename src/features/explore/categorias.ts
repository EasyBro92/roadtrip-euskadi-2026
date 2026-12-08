import { Building2, Car, Castle, Footprints, Home, Landmark, Mountain, Ship, Sun, TrainFront, Trees, Umbrella, UtensilsCrossed, Wine, type LucideIcon } from "lucide-react";
import type { RouteTag, RouteTemplate, RouteTipo } from "../../types";

/**
 * Las categorías de viaje, con su icono, su color y una frase.
 *
 * Isidro pidió los viajes "mejor categorizados" y en tarjetas, no en filas
 * de botones. Las mismas tarjetas salen en el inicio y en Explorar, así que
 * viven aquí una sola vez.
 */
export interface Categoria<T extends string> {
  id: T;
  etiqueta: string;
  frase: string;
  icono: LucideIcon;
  /** Degradado de la tarjeta: cada categoría se reconoce por su color. */
  fondo: string;
}

export const TIPOS_DE_VIAJE: Categoria<RouteTipo>[] = [
  { id: "roadtrip", etiqueta: "Road trips", frase: "Varios días en coche", icono: Car, fondo: "linear-gradient(135deg,#1f6fd8,#0c3866)" },
  { id: "escapada", etiqueta: "Escapadas", frase: "Un día y vuelta a casa", icono: Sun, fondo: "linear-gradient(135deg,#ff9f1a,#e0457b)" },
  { id: "ciudad", etiqueta: "Ciudades", frase: "Lo mejor de la ciudad", icono: Building2, fondo: "linear-gradient(135deg,#7c3aed,#3730a3)" },
  { id: "tren", etiqueta: "En tren", frase: "Sin conducir", icono: TrainFront, fondo: "linear-gradient(135deg,#ef4444,#991b1b)" },
  { id: "a-pie", etiqueta: "A pie", frase: "Caminos de varios días", icono: Footprints, fondo: "linear-gradient(135deg,#16a34a,#14532d)" },
  { id: "barco", etiqueta: "En barco", frase: "Islas, ríos y fiordos", icono: Ship, fondo: "linear-gradient(135deg,#06b6d4,#0e5a8a)" },
];

export const TEMAS: Categoria<RouteTag>[] = [
  { id: "costa", etiqueta: "Costa", frase: "Calas, faros y playas", icono: Umbrella, fondo: "linear-gradient(135deg,#0ea5e9,#0369a1)" },
  { id: "montaña", etiqueta: "Montaña", frase: "Puertos, valles y miradores", icono: Mountain, fondo: "linear-gradient(135deg,#64748b,#1e3a5f)" },
  { id: "pueblos", etiqueta: "Pueblos", frase: "Cascos viejos con encanto", icono: Home, fondo: "linear-gradient(135deg,#f59e0b,#b45309)" },
  { id: "naturaleza", etiqueta: "Naturaleza", frase: "Parques, bosques y lagos", icono: Trees, fondo: "linear-gradient(135deg,#22c55e,#166534)" },
  { id: "cultura", etiqueta: "Cultura", frase: "Museos y monumentos", icono: Landmark, fondo: "linear-gradient(135deg,#a855f7,#6b21a8)" },
  { id: "gastronomia", etiqueta: "Gastronomía", frase: "Comer bien por el camino", icono: UtensilsCrossed, fondo: "linear-gradient(135deg,#f97316,#c2410c)" },
  { id: "vino", etiqueta: "Vino", frase: "Bodegas y viñedos", icono: Wine, fondo: "linear-gradient(135deg,#be123c,#701a35)" },
  { id: "castillos", etiqueta: "Castillos", frase: "Fortalezas y murallas", icono: Castle, fondo: "linear-gradient(135deg,#78716c,#3f3a36)" },
];

export const tipoDe = (r: RouteTemplate): RouteTipo => r.tipo ?? "roadtrip";

export function contarTipo(rutas: RouteTemplate[], tipo: RouteTipo): number {
  return rutas.filter((r) => tipoDe(r) === tipo).length;
}

export function contarTema(rutas: RouteTemplate[], tema: RouteTag): number {
  return rutas.filter((r) => r.tags?.includes(tema)).length;
}
