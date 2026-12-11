import { BedDouble, Check, ChevronRight, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import { formatDateShort } from "../../utils/format";
import { nochesPorDia } from "./alojamiento";

/**
 * "¿Dónde dormís esta noche?": una tarjeta grande, de color, arriba del día.
 *
 * Un botón con borde al final de la lista de paradas no lo veía nadie: con
 * cuatro o cinco paradas quedaba fuera de la pantalla. Esto va arriba, con
 * el color de los hoteles y un botón lleno, imposible de pasar por alto.
 */
export function TarjetaDormirHoy({ dayId, numeroDia }: { dayId: string; numeroDia: number }) {
  const openModal = useUIStore((s) => s.openModal);
  return (
    <div
      className="aparece-arriba relative mt-3 overflow-hidden rounded-(--radius-card) p-4 text-white shadow-(--shadow-card)"
      style={{ background: "linear-gradient(135deg, var(--color-hotel), color-mix(in srgb, var(--color-hotel) 55%, var(--color-brand)))" }}
    >
      <BedDouble size={84} strokeWidth={1.2} className="absolute -bottom-3 -right-3 text-white/15" aria-hidden="true" />
      <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Noche del día {numeroDia}</p>
      <p className="mt-0.5 text-lg font-extrabold leading-tight">¿Dónde dormís esta noche?</p>
      <p className="mt-1 max-w-[85%] text-sm text-white/85">Mira los hoteles de la zona, compara precios y apúntalo aquí.</p>
      <button
        onClick={() => openModal({ type: "anadir-hotel", dayId })}
        className="relative mt-3 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-(--color-text) shadow-md transition-transform active:scale-[0.97]"
      >
        <Plus size={16} className="text-(--color-hotel)" aria-hidden="true" /> Añadir hotel
      </button>
    </div>
  );
}

/**
 * Las noches del viaje de un vistazo, en la portada: cada una con su hotel o
 * con un "+" para añadirlo. Se ve qué falta sin entrar en ningún menú.
 */
export function TiraDeNoches({ className = "", sinCabecera = false }: { className?: string; sinCabecera?: boolean }) {
  const days = useTripStore((s) => s.trip.days);
  const stopsById = useTripStore((s) => s.stopsById);
  const openModal = useUIStore((s) => s.openModal);
  const navigate = useNavigate();

  const todas = nochesPorDia(days, stopsById);
  const noches = todas.length > 1 ? todas.slice(0, -1) : [];
  if (noches.length === 0) return null;
  const faltan = noches.filter((n) => !n.nombre).length;

  return (
    <section aria-label="Hoteles del viaje" className={className}>
      {!sinCabecera && (
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-(--color-text)">Dónde dormís</h2>
          <p className="text-xs text-(--color-text-muted)">
            {faltan === 0 ? "Todas las noches tienen hotel" : `${faltan} ${faltan === 1 ? "noche" : "noches"} sin hotel`}
          </p>
        </div>
        <button
          onClick={() => openModal({ type: "anadir-hotel" })}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-(--color-hotel) px-3.5 py-2 text-sm font-bold text-white shadow-(--shadow-card) transition-transform active:scale-[0.97]"
        >
          <Plus size={15} aria-hidden="true" /> Añadir hotel
        </button>
      </div>
      )}
      <ul className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2">
        {noches.map((n, i) => {
          const dia = days.find((d) => d.id === n.dayId)!;
          const tiene = !!n.nombre;
          return (
            <li key={n.dayId} className="snap-start">
              <button
                onClick={() => (tiene ? navigate("/mas/dormir") : openModal({ type: "anadir-hotel", dayId: n.dayId }))}
                className={`levanta flex h-full w-40 flex-col items-start gap-1.5 rounded-(--radius-card) p-3 text-left shadow-(--shadow-card) ${
                  tiene ? "border bg-(--color-surface)" : "border-2 border-dashed bg-(--color-surface)"
                }`}
                style={{ borderColor: tiene ? "var(--color-border)" : "var(--color-hotel)" }}
                aria-label={tiene ? `Noche ${i + 1}: ${n.nombre}` : `Noche ${i + 1}: añadir hotel`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full ${tiene ? "bg-(--color-hotel) text-white" : "text-(--color-hotel)"}`}
                  style={tiene ? undefined : { background: "color-mix(in srgb, var(--color-hotel) 12%, transparent)" }}
                >
                  {tiene ? <Check size={17} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-(--color-text-muted)">
                  Noche {i + 1} · {formatDateShort(dia.date)}
                </span>
                <span className={`line-clamp-2 text-sm font-semibold leading-tight ${tiene ? "text-(--color-text)" : "text-(--color-hotel)"}`}>
                  {n.nombre ?? "Añadir hotel"}
                </span>
                {tiene && (
                  <span className="mt-auto flex items-center text-xs font-medium text-(--color-link)">
                    Ver <ChevronRight size={13} aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
