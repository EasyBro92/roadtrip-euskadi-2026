import { BedDouble, Building2, LocateFixed, Loader2, MapPin, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ubicar } from "../../services/generator/ItineraryGeneratorService";
import type { Coordinates } from "../../types";
import { useLocationStore } from "../../stores/useLocationStore";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import { formatDateLong } from "../../utils/format";
import { diaSiguiente } from "../../utils/reservas";
import { HotelesCerca } from "./HotelesCerca";
import { lugarDeLaNoche, nochesPorDia } from "./alojamiento";

/**
 * "Añadir hotel": los hoteles del sitio donde acabas un día, o de donde estás
 * ahora mismo, y al tocar uno su ficha con la comparación de precios.
 *
 * Se abre desde el itinerario, desde la portada del viaje, desde la lista de
 * hoteles vacía y justo después de crear un viaje, que es cuando antes no se
 * preguntaba nada.
 */
export function AnadirHotelModal({ dayId, titulo = "Añadir hotel" }: { dayId?: string; titulo?: string }) {
  const days = useTripStore((s) => s.trip.days);
  const stopsById = useTripStore((s) => s.stopsById);
  const viajeros = useTripStore((s) => s.trip.travelers.length);
  const nombreViaje = useTripStore((s) => s.trip.name);
  const closeModal = useUIStore((s) => s.closeModal);
  const pedirPosicion = useLocationStore((s) => s.requestSinglePosition);
  const posicion = useLocationStore((s) => s.position);

  const noches = nochesPorDia(days, stopsById);
  // La última noche no cuenta (ese día se vuelve), salvo en un viaje de un día.
  const elegibles = noches.length > 1 ? noches.slice(0, -1) : noches;
  const inicial = elegibles.find((n) => n.dayId === dayId) ?? elegibles.find((n) => !n.stopId) ?? elegibles[0];

  const [nocheId, setNocheId] = useState(inicial?.dayId ?? "");
  const [dondeBuscar, setDondeBuscar] = useState<"dia" | "aqui" | "ciudad">("dia");
  // La ciudad del día si está apuntada (los viajes nuevos la traen del
  // destino); si no, el nombre del viaje, que a veces lo es.
  const [textoCiudad, setTextoCiudad] = useState(() => days.find((d) => d.id === inicial?.dayId)?.city ?? nombreViaje);
  const [ciudadBuscada, setCiudadBuscada] = useState<{ nombre: string; centro: Coordinates | null } | null>(null);
  const [ubicando, setUbicando] = useState(false);
  const [localizando, setLocalizando] = useState(false);
  const [sinPosicion, setSinPosicion] = useState(false);

  const noche = elegibles.find((n) => n.dayId === nocheId);
  const dia = days.find((d) => d.id === nocheId);
  const lugar = noche && dia ? lugarDeLaNoche(dia, stopsById, noche.stopId) : null;
  // Un día sin paradas (un viaje recién creado a mano) no dice dónde: se
  // busca por ciudad, empezando por el nombre del viaje, que suele serlo.
  const sinLugar = !lugar?.centro;

  useEffect(() => {
    if (!sinLugar) return;
    setDondeBuscar("ciudad");
    if (textoCiudad.trim().length >= 3) void buscarCiudad(textoCiudad);
    // Sólo al abrir o al cambiar de noche.
  }, [nocheId]);

  if (!noche || !dia || !lugar) return null;

  const ciudad = dondeBuscar === "ciudad" && ciudadBuscada ? ciudadBuscada.nombre : lugar.ciudad;
  const centroBusqueda = dondeBuscar === "aqui" ? posicion : dondeBuscar === "ciudad" ? (ciudadBuscada?.centro ?? null) : lugar.centro;

  async function buscarCiudad(texto: string) {
    const nombre = texto.trim();
    if (nombre.length < 2) return;
    setDondeBuscar("ciudad");
    setUbicando(true);
    const centro = await ubicar(nombre).catch(() => null);
    setUbicando(false);
    setCiudadBuscada({ nombre, centro });
  }

  async function cercaDeMi() {
    setDondeBuscar("aqui");
    if (posicion) return;
    setLocalizando(true);
    const p = await pedirPosicion();
    setLocalizando(false);
    if (!p) {
      setSinPosicion(true);
      setDondeBuscar("dia");
    }
  }

  const segmento = (activo: boolean) =>
    `flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
      activo ? "bg-(--color-surface) text-(--color-text) shadow-sm" : "text-(--color-text-muted)"
    }`;

  return (
    <div className="fixed inset-0 z-[2100] flex items-end justify-center bg-black/40 velo-entra lg:items-center lg:p-6" onClick={closeModal}>
      <div className="safe-bottom max-h-[88dvh] w-full max-w-lg overflow-y-auto hoja-modal rounded-t-[28px] bg-(--color-surface) p-5 lg:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <BedDouble size={20} className="text-(--color-hotel)" aria-hidden="true" /> {titulo}
          </h2>
          <button aria-label="Cerrar" onClick={closeModal} className="flex h-9 w-9 items-center justify-center rounded-full active:bg-(--color-surface-muted)">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {elegibles.length > 1 && (
          <label className="block text-xs font-medium text-(--color-text-muted)">
            Para la noche
            <select
              value={nocheId}
              onChange={(e) => {
                setNocheId(e.target.value);
                setDondeBuscar("dia");
                setCiudadBuscada(null);
                const ciudadDelDia = days.find((d) => d.id === e.target.value)?.city;
                if (ciudadDelDia) setTextoCiudad(ciudadDelDia);
              }}
              className="mt-1 w-full rounded-xl border bg-(--color-surface) px-3 py-2.5 text-sm font-semibold text-(--color-text)"
              style={{ borderColor: "var(--color-border)" }}
            >
              {elegibles.map((n) => {
                const d = days.find((x) => x.id === n.dayId)!;
                return (
                  <option key={n.dayId} value={n.dayId}>
                    Día {d.index + 1} · {formatDateLong(d.date)}
                    {n.nombre ? ` · ${n.nombre}` : " · sin hotel"}
                  </option>
                );
              })}
            </select>
          </label>
        )}
        {elegibles.length === 1 && (
          <p className="text-sm text-(--color-text-muted)">
            Noche del {formatDateLong(dia.date)}
            {noche.nombre && <> · ya tienes {noche.nombre}</>}
          </p>
        )}

        <div role="radiogroup" aria-label="Dónde buscar" className="mt-3 flex gap-1 rounded-full bg-(--color-surface-muted) p-1">
          {!sinLugar && (
            <button role="radio" aria-checked={dondeBuscar === "dia"} onClick={() => setDondeBuscar("dia")} className={segmento(dondeBuscar === "dia")}>
              <MapPin size={14} className="shrink-0" aria-hidden="true" /> <span className="truncate">En {lugar.ciudad}</span>
            </button>
          )}
          <button role="radio" aria-checked={dondeBuscar === "ciudad"} onClick={() => setDondeBuscar("ciudad")} className={segmento(dondeBuscar === "ciudad")}>
            <Building2 size={14} className="shrink-0" aria-hidden="true" /> {sinLugar ? "En una ciudad" : "Otra ciudad"}
          </button>
          <button role="radio" aria-checked={dondeBuscar === "aqui"} onClick={() => void cercaDeMi()} className={segmento(dondeBuscar === "aqui")}>
            {localizando ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={14} aria-hidden="true" />} Cerca de mí
          </button>
        </div>
        {dondeBuscar === "ciudad" && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void buscarCiudad(textoCiudad);
            }}
          >
            <input
              value={textoCiudad}
              onChange={(e) => setTextoCiudad(e.target.value)}
              placeholder="Ciudad o pueblo"
              aria-label="Ciudad o pueblo"
              enterKeyHint="search"
              className="min-w-0 flex-1 rounded-xl border bg-(--color-surface) px-3 py-2 text-sm text-(--color-text)"
              style={{ borderColor: "var(--color-border)" }}
            />
            <button type="submit" className="flex items-center gap-1.5 rounded-xl bg-(--color-navigation) px-3 text-sm font-semibold text-white">
              <Search size={14} aria-hidden="true" /> Buscar
            </button>
          </form>
        )}
        {dondeBuscar === "ciudad" && ciudadBuscada && !ciudadBuscada.centro && !ubicando && (
          <p className="mt-1.5 text-xs text-(--color-text-muted)">No encuentro "{ciudadBuscada.nombre}" en el mapa. Prueba con el nombre de la ciudad.</p>
        )}
        {sinPosicion && <p className="mt-1.5 text-xs text-(--color-text-muted)">No he podido saber dónde estás. Revisa el permiso de ubicación.</p>}

        <div className="mt-2">
          {(dondeBuscar === "aqui" && localizando) || (dondeBuscar === "ciudad" && ubicando) ? (
            <p className="flex items-center gap-2 py-3 text-sm text-(--color-text-muted)">
              <Loader2 size={15} className="animate-spin" aria-hidden="true" /> {localizando ? "Buscando dónde estás…" : "Buscando la ciudad…"}
            </p>
          ) : dondeBuscar === "ciudad" && !ciudadBuscada ? null : (
            <HotelesCerca
              key={`${nocheId}-${dondeBuscar}-${ciudadBuscada?.nombre ?? ""}`}
              suelto
              dayId={nocheId}
              centro={centroBusqueda}
              ciudad={ciudad}
              entrada={dia.date}
              salida={diaSiguiente(dia.date)}
              adultos={viajeros || 2}
              yaElegido={noche.nombre}
            />
          )}
        </div>
      </div>
    </div>
  );
}
