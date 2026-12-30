import { BedDouble, ExternalLink, Plane, PlaneTakeoff, type LucideIcon } from "lucide-react";
import { hayAfiliados, tieneAfiliado, type Proveedor } from "../config/afiliados";
import type { ISODate } from "../types";
import { formatDateShort } from "../utils/format";
import { openExternalUrl } from "../utils/openExternal";
import { urlBooking, urlExpedia, urlGoogleHoteles, urlSkyscanner, urlVuelos, type NivelGasto } from "../utils/reservas";

interface Oferta {
  proveedor: Proveedor;
  nombre: string;
  pista: string;
  url: string;
}

interface Props {
  /** Dónde se duerme. */
  destinoHotel: string;
  /** A dónde se vuela (de A a B: a la salida). */
  destinoVuelo: string;
  origen: string;
  alCambiarOrigen: (valor: string) => void;
  ida: ISODate;
  vuelta?: ISODate;
  salidaHotel: ISODate;
  viajeros: number;
  nivel: NivelGasto | null;
  vuelo: boolean;
  hotel: boolean;
  className?: string;
}

const TEXTO_NIVEL: Record<NivelGasto, string> = {
  ajustado: "Hoteles de 1–2 estrellas, los más baratos primero",
  normal: "Hoteles de 3 estrellas",
  capricho: "Hoteles de 4–5 estrellas",
};

/** Las que dejan comisión, delante. Entre iguales, el orden de la lista. */
function ordenar(ofertas: Oferta[]): Oferta[] {
  return [...ofertas].sort((a, b) => Number(tieneAfiliado(b.proveedor)) - Number(tieneAfiliado(a.proveedor)));
}

function Bloque({ icono: Icono, titulo, detalle, ofertas }: { icono: LucideIcon; titulo: string; detalle: string; ofertas: Oferta[] }) {
  return (
    <div className="mt-3 first:mt-0">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--color-brand-soft) text-(--color-link)">
          <Icono size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-tight text-(--color-text)">{titulo}</h3>
          <p className="truncate text-xs text-(--color-text-muted)">{detalle}</p>
        </div>
      </div>
      <div className="cascada mt-2.5 grid gap-2 sm:grid-cols-2">
        {ofertas.map((o, i) => (
          <button
            key={o.proveedor}
            onClick={() => openExternalUrl(o.url)}
            className={`levanta flex items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left ${i === 0 ? "border-(--color-navigation)" : ""}`}
            style={
              i === 0
                ? { background: "color-mix(in srgb, var(--color-navigation) 8%, var(--color-surface))" }
                : { borderColor: "var(--color-border)", background: "var(--color-surface)" }
            }
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-(--color-text)">{o.nombre}</span>
              <span className="block text-xs leading-snug text-(--color-text-muted)">{o.pista}</span>
            </span>
            <ExternalLink size={16} className="shrink-0 text-(--color-link)" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Vuelo y hotel para el viaje, ya acotados con lo que se ha contestado:
 * fechas, viajeros y presupuesto. Cada botón abre la web de reservas con la
 * búsqueda hecha; si hay programa de afiliado, con la comisión puesta.
 */
export function OfertasViaje({ destinoHotel, destinoVuelo, origen, alCambiarOrigen, ida, vuelta, salidaHotel, viajeros, nivel, vuelo, hotel, className = "" }: Props) {
  const adultos = Math.max(1, viajeros);
  const noches = Math.max(1, Math.round((new Date(salidaHotel).getTime() - new Date(ida).getTime()) / 86_400_000));

  const hoteles = ordenar([
    { proveedor: "booking", nombre: "Booking", pista: nivel ? TEXTO_NIVEL[nivel] : "Con fechas y viajeros puestos", url: urlBooking(destinoHotel, ida, salidaHotel, adultos, nivel ?? undefined, "propuesta") },
    { proveedor: "expedia", nombre: "Expedia", pista: "Otra web para comparar precios", url: urlExpedia(destinoHotel, ida, salidaHotel, adultos, nivel ?? undefined) },
    { proveedor: "googleHoteles", nombre: "Google Hoteles", pista: "Precios de varias webs juntos", url: urlGoogleHoteles(`Hoteles en ${destinoHotel}`, ida, salidaHotel, adultos) },
  ]);

  const skyscanner = urlSkyscanner(origen, destinoVuelo, ida, vuelta, adultos);
  const vuelos = ordenar([
    ...(skyscanner ? [{ proveedor: "skyscanner" as const, nombre: "Skyscanner", pista: "Compara todas las aerolíneas", url: skyscanner }] : []),
    { proveedor: "googleVuelos", nombre: "Google Flights", pista: "Precios por día, para elegir fecha", url: urlVuelos(origen, destinoVuelo, ida, vuelta, adultos) },
  ]);

  const proveedores = [...(hotel ? hoteles : []), ...(vuelo ? vuelos : [])].map((o) => o.proveedor);

  return (
    <section
      aria-label="Reserva tu viaje"
      className={`rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card) ${className}`}
      style={{ borderColor: "var(--color-border)" }}
    >
      {hotel && (
        <Bloque
          icono={BedDouble}
          titulo={`Hotel en ${destinoHotel}`}
          detalle={`${formatDateShort(ida)} → ${formatDateShort(salidaHotel)} · ${noches} ${noches === 1 ? "noche" : "noches"} · ${adultos} ${adultos === 1 ? "persona" : "personas"}`}
          ofertas={hoteles}
        />
      )}

      {vuelo && (
        <div className={hotel ? "mt-5 border-t pt-4" : ""} style={hotel ? { borderColor: "var(--color-border)" } : undefined}>
          <Bloque
            icono={Plane}
            titulo={`Vuelo a ${destinoVuelo}`}
            detalle={`${formatDateShort(ida)}${vuelta ? ` → ${formatDateShort(vuelta)}` : " · solo ida"} · ${adultos} ${adultos === 1 ? "adulto" : "adultos"}`}
            ofertas={vuelos}
          />
          <label className="mt-2.5 flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <PlaneTakeoff size={16} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
            <span className="sr-only">Vuelas desde</span>
            <input
              value={origen}
              onChange={(e) => alCambiarOrigen(e.target.value)}
              placeholder="¿Desde dónde vuelas?"
              className="min-w-0 flex-1 bg-transparent text-sm text-(--color-text) placeholder:text-(--color-text-muted) focus:outline-none"
            />
          </label>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-snug text-(--color-text-muted)">
        Se abre la web de reservas con tu búsqueda hecha. Reservas y pagas allí.
        {hayAfiliados(proveedores) && " Algunos enlaces son de afiliado: si reservas, Easy Travel se lleva una pequeña comisión, sin que a ti te cueste más."}
      </p>
    </section>
  );
}
