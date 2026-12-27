import {
  BedDouble,
  Binoculars,
  Building2,
  Camera,
  Castle,
  CircleParking,
  Home,
  Landmark,
  MapPin,
  Mountain,
  ScrollText,
  Trees,
  Trophy,
  Umbrella,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Coordinates, StopCategory } from "../types";
import { useFotoAutomatica } from "../hooks/useFotoAutomatica";
import { useFotoRemota } from "../hooks/useFotoRemota";
import { categoryGradient } from "../utils/categoryGradient";

/**
 * El icono de cada categoría de parada.
 *
 * Google Maps, TripAdvisor y Booking enseñan todos un símbolo dentro de la
 * miniatura, y no por adorno: en una lista de treinta paradas el icono se lee
 * antes que el nombre, y dice de un vistazo si lo siguiente es una comida, un
 * hotel o un mirador. Aquí sólo había un cuadrado de color, y el color por sí
 * solo hay que aprendérselo.
 */
const ICONOS: Record<StopCategory, LucideIcon> = {
  naturaleza: Trees,
  paisaje: Mountain,
  fotografia: Camera,
  mirador: Binoculars,
  gastronomia: UtensilsCrossed,
  hotel: BedDouble,
  estadio: Trophy,
  cultura: Landmark,
  ciudad: Building2,
  pueblo: Home,
  historia: ScrollText,
  aparcamiento: CircleParking,
  playa: Umbrella,
  castillo: Castle,
};

interface CategoryThumbProps {
  category: StopCategory;
  /** Foto real de la parada, si la hay: manda sobre el icono. */
  heroImage?: string;
  /**
   * Quién es, para buscarle foto si no trae. Sin esto se queda con el icono,
   * que es lo correcto donde no se sabe qué sitio es.
   */
  lugar?: { nombre: string; coordinates: Coordinates };
  /** Tamaño y forma, en clases: "h-12 w-12 rounded-xl". */
  className?: string;
  iconSize?: number;
  /** Ancho al que se ve, en píxeles CSS: se pide la foto a ese tamaño. */
  ancho?: number;
}

/**
 * La miniatura de una parada: su foto si la tiene, y si no el degradado de su
 * categoría con el icono encima.
 *
 * Con foto no se dibuja el icono: taparía justo lo que se quiere ver.
 */
export function CategoryThumb({ category, heroImage: propia, lugar, className = "h-12 w-12 rounded-xl", iconSize = 22, ancho = 80 }: CategoryThumbProps) {
  const Icon = ICONOS[category] ?? MapPin;
  // La que trae la parada manda siempre; la automática sólo rellena el hueco.
  const automatica = useFotoAutomatica(!propia && lugar ? { ...lugar, category } : undefined);
  const heroImage = propia ?? automatica;
  // La foto va encima del icono como <img> y no como fondo CSS: si no carga
  // (sin cobertura, Wikimedia caído) se quita y vuelve a verse el icono. Con
  // fondo CSS quedaba un cuadrado de color liso que no decía nada.
  const foto = useFotoRemota(heroImage, ancho);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={{ background: categoryGradient(category) }}
      aria-hidden="true"
    >
      {/*
       * Blanco a media opacidad, no del todo: sobre el degradado un blanco
       * puro pesa más que el nombre de la parada, que es lo que se lee.
       */}
      <Icon size={iconSize} className="text-white/85" strokeWidth={1.75} />
      {foto.src && (
        <img
          ref={foto.ref}
          src={foto.src}
          alt=""
          loading="lazy"
          decoding="async"
          data-cargada={foto.cargada || undefined}
          className="foto-aparece absolute inset-0 h-full w-full object-cover"
          onError={foto.onError}
          onLoad={foto.onLoad}
        />
      )}
    </div>
  );
}
