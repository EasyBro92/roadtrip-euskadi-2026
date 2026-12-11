import { ArrowLeft, Check, ChevronRight, ExternalLink, Globe, Loader2, MapPin, Phone, Plus, RotateCcw, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { AlojamientosService, ETIQUETA_TIPO, type Alojamiento } from "../../services/places/AlojamientosService";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import type { Coordinates, ID, ISODate } from "../../types";
import { formatDateShort, formatKm } from "../../utils/format";
import { openExternalUrl } from "../../utils/openExternal";
import { urlBooking, urlExpedia, urlGoogleHoteles, urlGoogleMaps } from "../../utils/reservas";

interface Props {
  dayId: ID;
  /** Dónde buscar. Sin punto no se busca: sólo queda la búsqueda por ciudad. */
  centro: Coordinates | null;
  ciudad: string;
  entrada: ISODate;
  salida: ISODate;
  adultos: number;
  /** El alojamiento que ya tiene esa noche, para no ofrecer añadirlo otra vez. */
  yaElegido: string | null;
  /** Qué hacer tras apuntar uno (p. ej. cerrar el modal). */
  alAnadir?: () => void;
  /** Sin el fondo gris ni el borde de arriba: para usarlo dentro de un modal. */
  suelto?: boolean;
}

/**
 * Hoteles reales alrededor de un punto. Tocando uno se abre su ficha con la
 * web oficial y la comparación de precios (Google Hoteles, Booking, Expedia),
 * como cuando tocas un hotel en Google Maps. Reservar se hace fuera.
 */
export function HotelesCerca({ dayId, centro, ciudad, entrada, salida, adultos, yaElegido, alAnadir, suelto = false }: Props) {
  const addStop = useTripStore((s) => s.addStop);
  const updateStop = useTripStore((s) => s.updateStop);
  const pushToast = useUIStore((s) => s.pushToast);
  const [estado, setEstado] = useState<{ cargando: boolean; lista: Alojamiento[]; error: string | null }>({ cargando: !!centro, lista: [], error: null });
  const [intento, setIntento] = useState(0);
  const [anadidos, setAnadidos] = useState<Set<string>>(new Set());
  const [abierto, setAbierto] = useState<Alojamiento | null>(null);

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

  const yaNombre = yaElegido?.trim().toLowerCase();
  const estaElegido = (a: Alojamiento) => anadidos.has(a.id) || a.nombre.trim().toLowerCase() === yaNombre;

  function elegir(a: Alojamiento) {
    const id = addStop(dayId, { name: a.nombre, category: "hotel", coordinates: a.coordinates, shortDescription: ETIQUETA_TIPO[a.tipo] });
    if (id && a.web) updateStop(id, { officialUrl: a.web });
    setAnadidos((s) => new Set(s).add(a.id));
    pushToast(`${a.nombre} apuntado para esa noche`, "success");
    alAnadir?.();
  }

  const caja = suelto ? "" : "border-t bg-(--color-surface-muted)/50 px-3 pb-3 pt-2";
  const borde = suelto ? undefined : { borderColor: "var(--color-border)" };

  if (abierto) {
    return (
      <div className={caja} style={borde}>
        <FichaHotel
          hotel={abierto}
          ciudad={ciudad}
          entrada={entrada}
          salida={salida}
          adultos={adultos}
          elegido={estaElegido(abierto)}
          alVolver={() => setAbierto(null)}
          alElegir={() => elegir(abierto)}
        />
      </div>
    );
  }

  return (
    <div className={caja} style={borde}>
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

      {!centro && <p className="py-2 text-sm text-(--color-text-muted)">Este día aún no tiene paradas. Busca cerca de ti o compara precios en toda la ciudad.</p>}

      {centro && !estado.cargando && !estado.error && estado.lista.length === 0 && (
        <p className="py-2 text-sm text-(--color-text-muted)">OpenStreetMap no tiene alojamientos a menos de 3 km. Compara precios en toda la zona.</p>
      )}

      {estado.lista.length > 0 && (
        <ul className="divide-y" style={{ borderColor: "var(--color-border)" }} aria-label={`Alojamientos cerca de ${ciudad}`}>
          {estado.lista.map((a) => {
            const elegido = estaElegido(a);
            return (
              <li key={a.id} className="flex items-center gap-2" style={{ borderColor: "var(--color-border)" }}>
                <button onClick={() => setAbierto(a)} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left" aria-label={`Ver ${a.nombre} y comparar precios`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-(--color-text)">{a.nombre}</span>
                    <span className="flex items-center gap-1 text-xs text-(--color-text-muted)">
                      {ETIQUETA_TIPO[a.tipo]}
                      {a.estrellas && <Estrellas n={a.estrellas} />}
                      <span className="whitespace-nowrap">· a {formatKm(a.distanciaMetros)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-(--color-link)">Precios</span>
                  <ChevronRight size={16} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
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
        onClick={() => openExternalUrl(urlGoogleHoteles(`Hoteles en ${ciudad}`, entrada, salida, adultos))}
        className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium text-(--color-link)"
      >
        <ExternalLink size={14} aria-hidden="true" /> Comparar precios en todo {ciudad}
      </button>
      <p className="text-center text-[11px] text-(--color-text-muted)">Datos de OpenStreetMap. La reserva se hace en la web de cada sitio.</p>
    </div>
  );
}

function Estrellas({ n }: { n: number }) {
  return (
    <span className="flex items-center text-(--color-accent)" aria-label={`${n} estrellas`}>
      {Array.from({ length: n }, (_, i) => (
        <Star key={i} size={11} fill="currentColor" aria-hidden="true" />
      ))}
    </span>
  );
}

/**
 * La ficha de un hotel: lo que se sabe de él y dónde comparar precios.
 *
 * Los precios no se pueden enseñar dentro de la app sin pagar una API de
 * reservas, así que cada fila abre una web que sí los compara, con el hotel
 * y las fechas de la noche ya puestos. Google Hoteles es lo mismo que sale al
 * tocar un hotel en Google Maps: los precios de varias webs juntos.
 */
function FichaHotel({
  hotel,
  ciudad,
  entrada,
  salida,
  adultos,
  elegido,
  alVolver,
  alElegir,
}: {
  hotel: Alojamiento;
  ciudad: string;
  entrada: ISODate;
  salida: ISODate;
  adultos: number;
  elegido: boolean;
  alVolver: () => void;
  alElegir: () => void;
}) {
  const busqueda = `${hotel.nombre}, ${ciudad}`;
  const comparadores = [
    { nombre: "Google Hoteles", pista: "Los precios de varias webs juntos, como en Google Maps", url: urlGoogleHoteles(busqueda, entrada, salida, adultos) },
    { nombre: "Booking", pista: "Con las fechas y los viajeros puestos", url: urlBooking(busqueda, entrada, salida, adultos) },
    { nombre: "Expedia", pista: "Otra web para comparar", url: urlExpedia(busqueda, entrada, salida, adultos) },
  ];
  const pastilla = "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold text-(--color-link)";

  return (
    <div className="aparece-arriba py-1">
      <button onClick={alVolver} className="-ml-1 mb-1 flex items-center gap-1 py-1 text-sm font-medium text-(--color-link)">
        <ArrowLeft size={16} aria-hidden="true" /> Todos los hoteles
      </button>
      <h3 className="text-lg font-bold leading-tight text-(--color-text)">{hotel.nombre}</h3>
      <p className="mt-0.5 flex items-center gap-1 text-xs text-(--color-text-muted)">
        {ETIQUETA_TIPO[hotel.tipo]}
        {hotel.estrellas && <Estrellas n={hotel.estrellas} />}
        <span>· a {formatKm(hotel.distanciaMetros)}</span>
      </p>
      {hotel.direccion && <p className="mt-1 text-xs text-(--color-text)">{hotel.direccion}</p>}
      <p className="mt-1 text-xs text-(--color-text-muted)">
        Noche del {formatDateShort(entrada)} al {formatDateShort(salida)} · {adultos} {adultos === 1 ? "persona" : "personas"}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {hotel.web && (
          <button onClick={() => openExternalUrl(hotel.web!)} className={pastilla} style={{ borderColor: "var(--color-border)" }}>
            <Globe size={14} aria-hidden="true" /> Web oficial
          </button>
        )}
        <button onClick={() => openExternalUrl(urlGoogleMaps(busqueda))} className={pastilla} style={{ borderColor: "var(--color-border)" }}>
          <MapPin size={14} aria-hidden="true" /> Google Maps
        </button>
        {hotel.telefono && (
          <a href={`tel:${hotel.telefono.replace(/[^\d+]/g, "")}`} className={pastilla} style={{ borderColor: "var(--color-border)" }}>
            <Phone size={14} aria-hidden="true" /> Llamar
          </a>
        )}
      </div>

      <h4 className="mt-4 text-sm font-bold text-(--color-text)">Comparar precios</h4>
      <ul className="mt-1.5 overflow-hidden rounded-xl border bg-(--color-surface)" style={{ borderColor: "var(--color-border)" }}>
        {comparadores.map((c, i) => (
          <li key={c.nombre} className={i > 0 ? "border-t" : ""} style={{ borderColor: "var(--color-border)" }}>
            <button onClick={() => openExternalUrl(c.url)} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-(--color-surface-muted)">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-(--color-text)">{c.nombre}</span>
                <span className="block text-xs text-(--color-text-muted)">{c.pista}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-(--color-link)">Ver precio</span>
              <ExternalLink size={14} className="shrink-0 text-(--color-link)" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <button
        onClick={alElegir}
        disabled={elegido}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-(--color-navigation) py-3 text-sm font-bold text-white disabled:bg-(--color-surface-muted) disabled:text-(--color-hotel)"
      >
        {elegido ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
        {elegido ? "Ya está en tu viaje" : "Añadir a mi viaje esa noche"}
      </button>
    </div>
  );
}
