import { CalendarDays, MapPin, Mountain } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { useEnPantalla } from "../../hooks/useEnPantalla";
import { useFotoAutomatica } from "../../hooks/useFotoAutomatica";
import { useFotoRemota } from "../../hooks/useFotoRemota";
import type { RouteTemplate, StopCategory } from "../../types";

const PARA_PORTADA: StopCategory[] = ["pueblo", "paisaje", "playa", "castillo", "naturaleza", "mirador"];

/**
 * Una ruta de ejemplo en el carrusel de ideas del inicio, como las ofertas
 * que Booking pone en su portada: foto grande, nombre y lo justo debajo.
 * La foto se busca cuando su carrusel asoma por la pantalla (ver
 * `CarruselIdeas`).
 */
export function TarjetaIdea({ ruta, alAbrir }: { ruta: RouteTemplate; alAbrir: () => void }) {
  const carruselVisto = useContext(CarruselVisto);
  const portada = ruta.stops.find((s) => PARA_PORTADA.includes(s.category)) ?? ruta.stops[0];
  const url = useFotoAutomatica(portada ? { nombre: portada.name, coordinates: portada.coordinates, category: portada.category } : undefined, carruselVisto);
  const foto = useFotoRemota(url, 240);

  return (
    <button
      onClick={alAbrir}
      className="tarjeta-elevable w-60 shrink-0 snap-start lg:w-[calc((100%-2.25rem)/4)] overflow-hidden rounded-2xl border bg-(--color-surface) text-left shadow-(--shadow-card)"
      style={{ borderColor: "var(--color-border)" }}
    >
      <div className="relative h-32 overflow-hidden lg:h-44" style={{ background: "linear-gradient(135deg, var(--color-navigation), var(--color-brand))" }}>
        <Mountain size={72} strokeWidth={1.2} className="absolute -right-3 -top-3 text-white/20" aria-hidden="true" />
        {foto.src && (
          <img
            ref={foto.ref}
            src={foto.src}
            alt=""
            loading="lazy"
            decoding="async"
            data-cargada={foto.cargada || undefined}
            onError={foto.onError}
            onLoad={foto.onLoad}
            className="foto-zoom foto-aparece absolute inset-0 h-full w-full object-cover"
          />
        )}
        <span className="absolute left-2.5 top-2.5 rounded-md bg-(--color-accent) px-2 py-0.5 text-xs font-bold text-[#1a1a1a]">{ruta.region}</span>
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-(--color-text)">{ruta.name}</p>
        <p className="mt-1.5 flex items-center gap-3 text-xs text-(--color-text-muted)">
          <span className="flex items-center gap-1">
            <CalendarDays size={13} aria-hidden="true" /> {ruta.dayCount} {ruta.dayCount === 1 ? "día" : "días"}
          </span>
          <span className="flex items-center gap-1">
            <MapPin size={13} aria-hidden="true" /> {ruta.stops.length} paradas
          </span>
        </p>
      </div>
    </button>
  );
}

const CarruselVisto = createContext(true);

/**
 * La fila de tarjetas que se desliza de lado.
 *
 * Antes cada tarjeta miraba si ella misma estaba en pantalla, y las que
 * quedaban a la derecha, tapadas por el borde del carrusel, no buscaban su
 * foto hasta que se deslizaba hasta ellas: se veían llegar las fotos una a
 * una al pasar el dedo. Ahora es la fila la que se vigila: en cuanto asoma,
 * todas sus tarjetas piden la foto a la vez, en una sola pregunta.
 */
export function CarruselIdeas({ children }: { children: ReactNode }) {
  const [ref, visto] = useEnPantalla<HTMLDivElement>();
  return (
    <div ref={ref} className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 lg:mx-0 lg:px-0 lg:py-1">
      <CarruselVisto.Provider value={visto}>{children}</CarruselVisto.Provider>
    </div>
  );
}
