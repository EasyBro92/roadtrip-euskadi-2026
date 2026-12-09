import { ArrowLeft, BedDouble, ChevronDown, MapPin, Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CategoryThumb } from "../components/CategoryThumb";
import { HotelesCerca } from "../features/itinerary/HotelesCerca";
import { destinoDelViaje, nochesPorDia } from "../features/itinerary/alojamiento";
import { TarjetaReservas } from "../components/TarjetaReservas";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { formatDateLong } from "../utils/format";
import { haversineDistanceMeters } from "../utils/geo";
import type { Coordinates } from "../types";
import { diaSiguiente } from "../utils/reservas";

/**
 * Dónde dormir cada noche, como la lista de reservas de Booking.
 *
 * Una tarjeta por noche con la fecha de entrada y salida, la ciudad y el
 * alojamiento si ya lo tienes. "Buscar hotel" despliega los alojamientos
 * reales de alrededor (OpenStreetMap): cada uno abre su web oficial o, si no
 * se sabe, Booking con ese hotel, las fechas y los viajeros ya puestos. La
 * última noche no sale: ese día se vuelve a casa.
 */
export function DormirPage() {
  const navigate = useNavigate();
  const days = useTripStore((s) => s.trip.days);
  const stopsById = useTripStore((s) => s.stopsById);
  const viajeros = useTripStore((s) => s.trip.travelers.length);
  const nombreViaje = useTripStore((s) => s.trip.name);
  const setCurrentDay = useTripStore((s) => s.setCurrentDay);
  const setCurrentStop = useTripStore((s) => s.setCurrentStop);
  const setBottomSheetState = useUIStore((s) => s.setBottomSheetState);
  const [abierta, setAbierta] = useState<string | null>(null);

  const noches = nochesPorDia(days, stopsById).slice(0, -1);
  const conSitio = noches.filter((n) => n.nombre).length;

  function ciudadDe(dayId: string, hotelId: string | null): string {
    const dia = days.find((d) => d.id === dayId);
    if (!dia) return "";
    if (dia.city) return dia.city;
    // Sin ciudad apuntada, un sitio del día que no sea el propio hotel ni un
    // aparcamiento: buscar en Booking por el nombre del hotel sólo encuentra
    // ese hotel. Si hay hotel, el sitio más cercano a él (es donde duermes);
    // si no, el último del día (es donde acabas).
    const sitios = dia.stopIds.map((id) => stopsById[id]).filter((s) => s?.enabled && s.category !== "hotel" && s.category !== "aparcamiento");
    const hotel = hotelId ? stopsById[hotelId] : null;
    if (hotel && sitios.length > 0) {
      const cercano = [...sitios].sort(
        (a, b) => haversineDistanceMeters(a.coordinates, hotel.coordinates) - haversineDistanceMeters(b.coordinates, hotel.coordinates),
      )[0];
      return cercano.name;
    }
    return sitios[sitios.length - 1]?.name ?? dia.title;
  }

  /**
   * Dónde buscar hotel esa noche: junto al que ya tienes, o si no donde
   * acabas el día (la última parada que no sea un aparcamiento).
   */
  function centroDe(dayId: string, hotelId: string | null): Coordinates | null {
    const hotel = hotelId ? stopsById[hotelId] : null;
    if (hotel) return hotel.coordinates;
    const dia = days.find((d) => d.id === dayId);
    const sitios = (dia?.stopIds ?? []).map((id) => stopsById[id]).filter((s) => s?.enabled && s.category !== "aparcamiento");
    return sitios[sitios.length - 1]?.coordinates ?? null;
  }

  /** "Buscar hotel" de arriba: despliega la primera noche que aún no tiene sitio. */
  function abrirPrimeraSinHotel() {
    const noche = noches.find((n) => !n.stopId) ?? noches[0];
    setAbierta(noche.dayId);
    requestAnimationFrame(() => document.getElementById(`noche-${noche.dayId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function verEnMapa(dayId: string, stopId: string) {
    setCurrentDay(dayId);
    setCurrentStop(stopId);
    setBottomSheetState("mid");
    navigate("/mapa");
  }

  return (
    <div className="safe-x h-full overflow-y-auto bg-(--color-bg) px-4 pt-4 pb-8">
      <button onClick={() => navigate(-1)} className="-ml-2 mb-2 flex h-11 items-center gap-1.5 rounded-full pl-2 pr-4 text-sm font-medium text-(--color-text) active:bg-(--color-surface-muted)">
        <ArrowLeft size={20} aria-hidden="true" /> Atrás
      </button>
      <h1 className="text-2xl font-bold">Hoteles y vuelos</h1>
      <p className="mb-4 mt-1 text-sm text-(--color-text-muted)">
        {noches.length === 0
          ? "Un viaje de un día: no hace falta alojamiento."
          : `${noches.length} ${noches.length === 1 ? "noche" : "noches"} · ${conSitio} con alojamiento${conSitio < noches.length ? ` · faltan ${noches.length - conSitio}` : ""}`}
      </p>

      {noches.length > 0 && (
        <div className="mb-5 h-2 overflow-hidden rounded-full bg-(--color-surface-muted)" aria-hidden="true">
          <div className="h-full rounded-full bg-(--color-hotel) transition-[width] duration-700" style={{ width: `${(conSitio / noches.length) * 100}%` }} />
        </div>
      )}

      {days.length > 0 && (
        <TarjetaReservas
          className="mb-5"
          titulo="Vuelo y hotel para el viaje"
          destino={destinoDelViaje(days, stopsById, nombreViaje)}
          ida={days[0].date}
          vuelta={days.length > 1 ? days[days.length - 1].date : undefined}
          salidaHotel={days.length > 1 ? days[days.length - 1].date : diaSiguiente(days[0].date)}
          adultos={viajeros || 2}
          alBuscarHotel={noches.length > 0 ? abrirPrimeraSinHotel : undefined}
        />
      )}

      {noches.length > 0 && <h2 className="mb-2 text-base font-bold">Dónde dormir cada noche</h2>}
      <ul className="cascada space-y-3">
        {noches.map((noche, i) => {
          const dia = days.find((d) => d.id === noche.dayId)!;
          const ciudad = ciudadDe(noche.dayId, noche.stopId);
          const parada = noche.stopId ? stopsById[noche.stopId] : null;
          return (
            <li
              key={noche.dayId}
              id={`noche-${noche.dayId}`}
              className="overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)"
              style={{ borderColor: "var(--color-border)" }}
            >
              <div className="flex gap-3 p-3">
                {parada ? (
                  <CategoryThumb category="hotel" heroImage={parada.heroImage} lugar={{ nombre: parada.name, coordinates: parada.coordinates }} className="h-20 w-20 rounded-xl" iconSize={28} />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-dashed text-(--color-text-muted)" style={{ borderColor: "var(--color-border)" }}>
                    <BedDouble size={26} aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">Noche {i + 1}</p>
                  <p className="truncate text-base font-semibold text-(--color-text)">{noche.nombre ?? `Sin alojamiento en ${ciudad}`}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-(--color-text-muted)">
                    <MapPin size={12} aria-hidden="true" /> {ciudad}
                    {noche.totalNoches > 1 && <> · noche {noche.numeroDeNoche} de {noche.totalNoches}</>}
                  </p>
                  <p className="mt-1 text-xs text-(--color-text)">
                    {formatDateLong(dia.date)} → {formatDateLong(diaSiguiente(dia.date))}
                  </p>
                </div>
              </div>
              {noche.sobrantes.length > 0 && (
                <p className="px-3 pb-2 text-xs text-(--color-skipped)">También {noche.sobrantes.join(", ")}: dos alojamientos la misma noche.</p>
              )}
              <div className="flex border-t" style={{ borderColor: "var(--color-border)" }}>
                {parada && (
                  <button onClick={() => verEnMapa(noche.dayId, parada.id)} className="flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-medium text-(--color-link)">
                    <MapPin size={15} aria-hidden="true" /> Ver en el mapa
                  </button>
                )}
                <button
                  onClick={() => setAbierta(abierta === noche.dayId ? null : noche.dayId)}
                  aria-expanded={abierta === noche.dayId}
                  className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-semibold ${parada ? "border-l text-(--color-text-muted)" : "bg-(--color-navigation) text-white"}`}
                  style={parada ? { borderColor: "var(--color-border)" } : undefined}
                >
                  <Search size={15} aria-hidden="true" /> {parada ? "Otras opciones" : "Buscar hotel"}
                  <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${abierta === noche.dayId ? "rotate-180" : ""}`} />
                </button>
              </div>
              {abierta === noche.dayId && (
                <HotelesCerca
                  dayId={noche.dayId}
                  centro={centroDe(noche.dayId, noche.stopId)}
                  ciudad={ciudad}
                  entrada={dia.date}
                  salida={diaSiguiente(dia.date)}
                  adultos={viajeros || 2}
                  yaElegido={noche.nombre}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

