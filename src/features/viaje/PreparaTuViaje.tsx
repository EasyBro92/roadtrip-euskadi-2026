import { BedDouble, Check, ChevronRight, MapPinned, Wallet, type LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import { formatEUR } from "../../utils/format";
import { nochesPorDia, nochesSinAlojamiento } from "../itinerary/alojamiento";
import { TiraDeNoches } from "../itinerary/TarjetasHotel";
import { pasosDelViaje } from "./pasosDelViaje";

function Paso({
  numero,
  icono: Icono,
  titulo,
  estado,
  hecho,
  accion,
  alPulsar,
  children,
}: {
  numero: number;
  icono: LucideIcon;
  titulo: string;
  estado: string;
  hecho: boolean;
  accion: string;
  alPulsar: () => void;
  children?: React.ReactNode;
}) {
  return (
    <li className="border-t first:border-t-0" style={{ borderColor: "var(--color-border)" }}>
      <button onClick={alPulsar} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-(--color-surface-muted)">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${hecho ? "bg-[#008234] text-white" : "bg-(--color-brand-soft) text-(--color-link)"}`}
          aria-hidden="true"
        >
          {hecho ? <Check size={19} strokeWidth={3} /> : <Icono size={19} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-(--color-text-muted)">Paso {numero}</span>
          <span className="block text-base font-bold leading-tight text-(--color-text)">{titulo}</span>
          <span className={`mt-0.5 block text-sm ${hecho ? "text-(--color-success)" : "text-(--color-text-muted)"}`}>{estado}</span>
        </span>
        <span className={`hidden shrink-0 text-sm font-bold sm:block ${hecho ? "text-(--color-text-muted)" : "text-(--color-link)"}`}>{accion}</span>
        <ChevronRight size={18} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
      </button>
      {children}
    </li>
  );
}

/**
 * "Prepara tu viaje": lo que falta, en orden, en la portada del viaje.
 *
 * Como la pantalla de un viaje en Wanderlog o en las reservas de Booking: un
 * viaje recién creado no es una lista de botones sueltos, es un camino. Qué
 * ver cada día, dónde dormir cada noche y cuánto gastar, cada uno con lo
 * que ya está hecho y un toque para seguir. Antes, al crear un viaje,
 * saltaba encima la ventana de hoteles antes de haber visto nada.
 */
export function PreparaTuViaje({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const trip = useTripStore((s) => s.trip);
  const stopsById = useTripStore((s) => s.stopsById);
  const openModal = useUIStore((s) => s.openModal);
  const numeroDeGastos = useTripStore((s) => s.expenses.length);

  const pasos = pasosDelViaje(trip, stopsById, numeroDeGastos);
  const sinHotel = nochesSinAlojamiento(nochesPorDia(trip.days, stopsById));
  const estados = [pasos.sitios.hecho, ...(pasos.hotel ? [pasos.hotel.hecho] : []), pasos.gastos.hecho];
  const total = estados.length;
  const hechosVisibles = estados.filter(Boolean).length;

  return (
    <section aria-label="Prepara tu viaje" className={className}>
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-(--color-text)">Prepara tu viaje</h2>
          <p className="text-xs text-(--color-text-muted)">{hechosVisibles === total ? "Todo listo. Buen viaje." : `${hechosVisibles} de ${total} pasos hechos`}</p>
        </div>
        <div className="mb-1 h-2 w-24 overflow-hidden rounded-full bg-(--color-surface-muted)" aria-hidden="true">
          <div className="barra-llena h-full rounded-full bg-[#008234] transition-all" style={{ width: `${(hechosVisibles / total) * 100}%` }} />
        </div>
      </div>
      <ol className="overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
        <Paso
          numero={1}
          icono={MapPinned}
          titulo="Qué ver cada día"
          estado={
            pasos.sitios.conPlan === 0
              ? "Ningún día tiene sitios todavía"
              : pasos.sitios.hecho
                ? `Los ${pasos.sitios.dias} días tienen plan`
                : `${pasos.sitios.conPlan} de ${pasos.sitios.dias} días con plan`
          }
          hecho={pasos.sitios.hecho}
          accion={pasos.sitios.hecho ? "Ver" : "Añadir sitios"}
          alPulsar={() => navigate(pasos.sitios.primerDiaVacio ? `/itinerario?dia=${pasos.sitios.primerDiaVacio}` : "/itinerario")}
        />
        {pasos.hotel && (
          <Paso
            numero={2}
            icono={BedDouble}
            titulo="Dónde dormir"
            estado={
              pasos.hotel.hecho
                ? pasos.hotel.noches === 1
                  ? "La noche tiene hotel"
                  : `Las ${pasos.hotel.noches} noches tienen hotel`
                : `${pasos.hotel.sinHotel} de ${pasos.hotel.noches} ${pasos.hotel.noches === 1 ? "noche" : "noches"} sin hotel`
            }
            hecho={pasos.hotel.hecho}
            accion={pasos.hotel.hecho ? "Ver" : "Añadir hotel"}
            alPulsar={() => (pasos.hotel!.hecho ? navigate("/mas/dormir") : openModal({ type: "anadir-hotel", dayId: sinHotel[0]?.dayId }))}
          >
            <TiraDeNoches sinCabecera className="px-4 pb-3" />
          </Paso>
        )}
        <Paso
          numero={pasos.hotel ? 3 : 2}
          icono={Wallet}
          titulo="Presupuesto y gastos"
          estado={
            pasos.gastos.hecho
              ? `${trip.budgetEUR > 0 ? `Presupuesto ${formatEUR(trip.budgetEUR)}` : "Sin presupuesto"} · ${pasos.gastos.gastos} ${pasos.gastos.gastos === 1 ? "gasto" : "gastos"}`
              : `${trip.travelers.length} ${trip.travelers.length === 1 ? "viajero" : "viajeros"} · ponle un presupuesto o apunta el primer gasto`
          }
          hecho={pasos.gastos.hecho}
          accion={pasos.gastos.hecho ? "Ver" : "Empezar"}
          alPulsar={() => navigate("/gastos")}
        />
      </ol>
    </section>
  );
}
