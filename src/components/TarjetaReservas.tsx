import { BedDouble, ExternalLink, Plane, PlaneTakeoff } from "lucide-react";
import { useState } from "react";
import { StorageService } from "../services/storage/StorageService";
import type { ISODate } from "../types";
import { formatDateShort } from "../utils/format";
import { openExternalUrl } from "../utils/openExternal";
import { urlBooking, urlVuelos } from "../utils/reservas";

/** Desde dónde sueles volar: se recuerda para no escribirlo en cada viaje. */
const CLAVE_ORIGEN = "vuelo-desde";

interface Props {
  /** A dónde se vuela. */
  destino: string;
  /** Dónde se busca hotel, si no es el mismo sitio (de A a B: se vuela a A y se duerme en B). */
  destinoHotel?: string;
  ida: ISODate;
  /** Sin vuelta, el vuelo es sólo de ida. */
  vuelta?: ISODate;
  /** Noche de salida del hotel; por defecto la vuelta. */
  salidaHotel: ISODate;
  adultos: number;
  /** Si se pasa, "Buscar hotel" hace esto (p. ej. ir a la lista de hoteles cerca) en vez de abrir Booking. */
  alBuscarHotel?: () => void;
  titulo?: string;
  className?: string;
}

/**
 * Vuelo y hotel para el viaje, a un toque. No se reserva nada aquí: abre
 * Google Flights y Booking con el destino, las fechas y los viajeros puestos.
 */
export function TarjetaReservas({ destino, destinoHotel, ida, vuelta, salidaHotel, adultos, alBuscarHotel, titulo = "Vuelo y hotel", className = "" }: Props) {
  const [origen, setOrigen] = useState(() => StorageService.get<string>(CLAVE_ORIGEN, ""));
  const sinDestino = destino.trim().length < 2;

  function cambiarOrigen(valor: string) {
    setOrigen(valor);
    StorageService.set(CLAVE_ORIGEN, valor);
  }

  return (
    <section
      aria-label={titulo}
      className={`rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card) ${className}`}
      style={{ borderColor: "var(--color-border)" }}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-(--color-brand-soft) text-(--color-link)">
          <Plane size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-(--color-text)">{titulo}</h2>
          <p className="truncate text-xs text-(--color-text-muted)">
            {sinDestino ? "Escribe el destino para buscar" : `${destino.trim()} · ${formatDateShort(ida)}${vuelta ? ` → ${formatDateShort(vuelta)}` : ""}`}
          </p>
        </div>
      </div>

      <label className="mt-3 flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
        <PlaneTakeoff size={16} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
        <span className="sr-only">Vuelas desde</span>
        <input
          value={origen}
          onChange={(e) => cambiarOrigen(e.target.value)}
          placeholder="¿Desde dónde vuelas?"
          className="min-w-0 flex-1 bg-transparent text-sm text-(--color-text) placeholder:text-(--color-text-muted) focus:outline-none"
        />
      </label>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          disabled={sinDestino}
          onClick={() => openExternalUrl(urlVuelos(origen, destino, ida, vuelta))}
          className="flex items-center justify-center gap-1.5 rounded-full bg-(--color-navigation) py-2.5 text-sm font-semibold text-white transition-transform active:scale-[0.97] disabled:opacity-50"
        >
          <Plane size={15} aria-hidden="true" /> Buscar vuelo
        </button>
        <button
          disabled={sinDestino}
          onClick={() => (alBuscarHotel ? alBuscarHotel() : openExternalUrl(urlBooking(destinoHotel || destino, ida, salidaHotel, adultos)))}
          className="flex items-center justify-center gap-1.5 rounded-full border-2 border-(--color-navigation) py-2 text-sm font-semibold text-(--color-link) transition-transform active:scale-[0.97] disabled:opacity-50"
        >
          <BedDouble size={15} aria-hidden="true" /> Buscar hotel
        </button>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-(--color-text-muted)">
        <ExternalLink size={11} aria-hidden="true" /> Se abre Google Flights o {alBuscarHotel ? "la lista de hoteles cerca" : "Booking"}, con las fechas puestas.
      </p>
    </section>
  );
}
