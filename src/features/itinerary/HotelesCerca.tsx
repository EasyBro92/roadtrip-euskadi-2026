import { Check, ExternalLink, Globe, Loader2, Plus, RotateCcw, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { AlojamientosService, ETIQUETA_TIPO, type Alojamiento } from "../../services/places/AlojamientosService";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import type { Coordinates, ID, ISODate } from "../../types";
import { formatKm } from "../../utils/format";
import { openExternalUrl } from "../../utils/openExternal";
import { urlBooking } from "../../utils/reservas";

interface Props {
  dayId: ID;
  /** Dónde buscar. Sin paradas ese día no hay punto: sólo queda Booking por ciudad. */
  centro: Coordinates | null;
  ciudad: string;
  entrada: ISODate;
  salida: ISODate;
  adultos: number;
  /** El alojamiento que ya tiene esa noche, para no ofrecer añadirlo otra vez. */
  yaElegido: string | null;
}

/**
 * Hoteles reales alrededor de donde acabas el día, con un toque a su web
 * oficial o, si OpenStreetMap no la tiene, a Booking con ese hotel, las
 * fechas de la noche y los viajeros ya puestos. Reservar se hace fuera.
 */
export function HotelesCerca({ dayId, centro, ciudad, entrada, salida, adultos, yaElegido }: Props) {
  const addStop = useTripStore((s) => s.addStop);
  const updateStop = useTripStore((s) => s.updateStop);
  const pushToast = useUIStore((s) => s.pushToast);
  const [estado, setEstado] = useState<{ cargando: boolean; lista: Alojamiento[]; error: string | null }>({ cargando: !!centro, lista: [], error: null });
  const [intento, setIntento] = useState(0);
  const [anadidos, setAnadidos] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!centro) return;
    let vivo = true;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    AlojamientosService.buscar(centro)
      .then((lista) => vivo && setEstado({ cargando: false, lista, error: null }))
      .catch((err: Error) => vivo && setEstado({ cargando: false, lista: [], error: err.message }));
    return () => {
      vivo = false;
    };
  }, [centro?.latitude, centro?.longitude, intento]);

  function elegir(a: Alojamiento) {
    const id = addStop(dayId, { name: a.nombre, category: "hotel", coordinates: a.coordinates, shortDescription: ETIQUETA_TIPO[a.tipo] });
    if (id && a.web) updateStop(id, { officialUrl: a.web });
    setAnadidos((s) => new Set(s).add(a.id));
    pushToast(`${a.nombre} apuntado para esa noche`, "success");
  }

  const yaNombre = yaElegido?.trim().toLowerCase();

  return (
    <div className="border-t bg-(--color-surface-muted)/50 px-3 pb-3 pt-2" style={{ borderColor: "var(--color-border)" }}>
      {estado.cargando && (
        <p className="flex items-center gap-2 py-3 text-sm text-(--color-text-muted)">
          <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Buscando alojamientos cerca…
        </p>
      )}

      {estado.error && (
        <div className="py-2 text-sm">
          <p className="text-(--color-text-muted)">{estado.error}</p>
          <button onClick={() => setIntento((n) => n + 1)} className="mt-1 flex items-center gap-1.5 font-medium text-(--color-link)">
            <RotateCcw size={14} aria-hidden="true" /> Reintentar
          </button>
        </div>
      )}

      {!centro && <p className="py-2 text-sm text-(--color-text-muted)">Añade alguna parada a este día para ver los alojamientos de alrededor.</p>}

      {centro && !estado.cargando && !estado.error && estado.lista.length === 0 && (
        <p className="py-2 text-sm text-(--color-text-muted)">OpenStreetMap no tiene alojamientos a menos de 3 km. Prueba en Booking con toda la zona.</p>
      )}

      {estado.lista.length > 0 && (
        <ul className="divide-y" style={{ borderColor: "var(--color-border)" }} aria-label={`Alojamientos cerca de ${ciudad}`}>
          {estado.lista.map((a) => {
            const elegido = anadidos.has(a.id) || a.nombre.trim().toLowerCase() === yaNombre;
            return (
              <li key={a.id} className="flex items-center gap-2 py-2.5" style={{ borderColor: "var(--color-border)" }}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-(--color-text)">{a.nombre}</p>
                  <p className="flex items-center gap-1 text-xs text-(--color-text-muted)">
                    {ETIQUETA_TIPO[a.tipo]}
                    {a.estrellas && (
                      <span className="flex items-center text-(--color-accent)" aria-label={`${a.estrellas} estrellas`}>
                        {Array.from({ length: a.estrellas }, (_, i) => (
                          <Star key={i} size={11} fill="currentColor" aria-hidden="true" />
                        ))}
                      </span>
                    )}
                    <span className="whitespace-nowrap">· a {formatKm(a.distanciaMetros)}</span>
                  </p>
                </div>
                <button
                  onClick={() => openExternalUrl(a.web ?? urlBooking(`${a.nombre}, ${ciudad}`, entrada, salida, adultos))}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-(--color-navigation) px-3 text-xs font-semibold text-white"
                  aria-label={a.web ? `Abrir la web oficial de ${a.nombre}` : `Buscar ${a.nombre} en Booking`}
                >
                  {a.web ? <Globe size={14} aria-hidden="true" /> : <ExternalLink size={14} aria-hidden="true" />}
                  {a.web ? "Web oficial" : "Booking"}
                </button>
                <button
                  onClick={() => !elegido && elegir(a)}
                  disabled={elegido}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-(--color-text) disabled:text-(--color-hotel)"
                  style={{ borderColor: "var(--color-border)" }}
                  aria-label={elegido ? `${a.nombre} ya está en el viaje` : `Apuntar ${a.nombre} para esa noche`}
                  title={elegido ? "Ya está en el viaje" : "Apuntar para esa noche"}
                >
                  {elegido ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        onClick={() => openExternalUrl(urlBooking(ciudad, entrada, salida, adultos))}
        className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium text-(--color-link)"
      >
        <ExternalLink size={14} aria-hidden="true" /> Ver todo {ciudad} en Booking
      </button>
      <p className="text-center text-[11px] text-(--color-text-muted)">Datos de OpenStreetMap. La reserva se hace en la web de cada sitio.</p>
    </div>
  );
}
