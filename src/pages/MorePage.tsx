import { Foto } from "../components/Foto";
import { BedDouble, BookImage, Bookmark, Car, ChevronDown, ChevronsUpDown, FileText, Globe2, HardDrive, CircleHelp, CloudDownload, Compass, CornerUpLeft, Flag, ListChecks, MapPinned, NotebookPen, Radar, Settings, Share2, Sparkles, Star, Trophy, type LucideIcon } from "lucide-react";
import { TituloPantalla } from "../components/TituloPantalla";
import { useNavigate } from "react-router-dom";
import { useT } from "../hooks/useT";
import { useTripStats } from "../hooks/useTripStats";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { formatEUR } from "../utils/format";
import { toISODate } from "../utils/dates";
import { portadaDelViaje } from "../utils/portadaViaje";
import { useState } from "react";

interface MoreItem {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

interface Grupo {
  title: string;
  /** Color del icono: cada grupo se reconoce de un vistazo. */
  color: string;
  items: MoreItem[];
}

/*
 * Más tenía 20 tarjetas iguales y varias repetidas (tres sitios para lo
 * offline, tres listas de sitios, tres de recuerdos). Ahora se ven las que se
 * usan, ordenadas según el momento del viaje, y el resto queda plegado en
 * "Más herramientas".
 */
const ANTES: Grupo = {
  title: "Antes de salir",
  color: "#1560d4",
  items: [
    { to: "/mas/dormir", label: "Hoteles y vuelos", description: "Hotel para cada noche y vuelos con tus fechas", icon: BedDouble },
    { to: "/mas/documentos", label: "Reservas y documentos", description: "PDFs y localizadores, también sin cobertura", icon: FileText },
    { to: "/mas/checklist", label: "Checklist", description: "Documentación, coche y equipaje", icon: ListChecks },
    { to: "/mas/preparar", label: "Llevarlo sin conexión", description: "Mapas y fichas descargados antes de salir", icon: CloudDownload },
  ],
};
const EN_RUTA: Grupo = {
  title: "En ruta",
  color: "#0f9f8f",
  items: [
    { to: "/mas/cerca", label: "Cerca de mí", description: "Gasolineras, farmacias, dónde comer", icon: Radar },
    { to: "/mas/copiloto", label: "Copiloto", description: "Qué hacer ahora según la hora y el día", icon: Sparkles },
    { to: "/mas/notas", label: "Notas del viaje", description: "Todo lo que habéis apuntado", icon: NotebookPen },
  ],
};
const RECUERDOS: Grupo = {
  title: "Recuerdos",
  color: "#e8476a",
  items: [
    { to: "/mas/album", label: "Álbum del viaje", description: "El viaje entero, para enseñarlo", icon: BookImage },
    { to: "/resumen", label: "Resumen", description: "Kilómetros, sitios y gastos del viaje", icon: Flag },
  ],
};
const AJUSTES: Grupo = {
  title: "Ajustes",
  color: "#64748b",
  items: [
    { to: "/mas/compartir", label: "Compartir", description: "Pasa el viaje a tu grupo", icon: Share2 },
    { to: "/mas/configuracion", label: "Configuración", description: "Fechas, viajeros, tema y privacidad", icon: Settings },
    { to: "/mas/ayuda", label: "Ayuda", description: "Preguntas frecuentes", icon: CircleHelp },
  ],
};
const HERRAMIENTAS: MoreItem[] = [
  { to: "/mas/lugares", label: "Lugares opcionales", description: "Ideas para añadir a cualquier día", icon: MapPinned },
  { to: "/mas/regreso", label: "Vuelta a casa", description: "Compara rutas de vuelta", icon: CornerUpLeft },
  { to: "/mas/coche", label: "Mi coche", description: "Consumo y repostajes", icon: Car },
  { to: "/mas/guardados", label: "Quiero ir", description: "Tus listas de sitios", icon: Bookmark },
  { to: "/mas/favoritos", label: "Favoritos", description: "Paradas marcadas en este viaje", icon: Star },
  { to: "/mas/visitados", label: "Dónde has estado", description: "Mapa de lo visitado", icon: Globe2 },
  { to: "/mas/valoraciones", label: "Mis valoraciones", description: "Lo que has puntuado", icon: Star },
  { to: "/mas/logros", label: "Logros", description: "Hitos del viaje", icon: Trophy },
  { to: "/mas/offline", label: "Espacio sin conexión", description: "Qué ocupa lo descargado", icon: HardDrive },
];

function Rejilla({ items, color, alAbrir, t }: { items: MoreItem[]; color: string; alAbrir: (to: string) => void; t: (s: string) => string }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3">
      {items.map((item) => (
        <button
          key={item.to}
          onClick={() => alAbrir(item.to)}
          title={t(item.description)}
          className="levanta flex min-h-[6.5rem] flex-col items-start gap-2 rounded-(--radius-card) border bg-(--color-surface) p-3 text-left shadow-(--shadow-card) active:bg-(--color-surface-muted)"
          style={{ borderColor: "var(--color-border)" }}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: color }}>
            <item.icon size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold leading-tight text-(--color-text)">{t(item.label)}</span>
            <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-(--color-text-muted)">{t(item.description)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function MorePage() {
  const { t } = useT();
  const navigate = useNavigate();
  const stats = useTripStats();
  const trip = useTripStore((s) => s.trip);
  const stopsById = useTripStore((s) => s.stopsById);

  // La portada sale de la primera parada que tenga foto, en el orden del
  // viaje: la primera de la primera etapa es la que mejor lo representa.
  const portada = portadaDelViaje(trip.days, stopsById);
  const openModal = useUIStore((s) => s.openModal);
  const [verTodo, setVerTodo] = useState(false);

  // Lo primero, lo que toca ahora: antes del viaje, prepararlo; durante, la
  // ruta; después, los recuerdos.
  const hoy = toISODate(new Date());
  const grupos = trip.startDate > hoy ? [ANTES, EN_RUTA, RECUERDOS, AJUSTES] : trip.endDate < hoy ? [RECUERDOS, ANTES, EN_RUTA, AJUSTES] : [EN_RUTA, ANTES, RECUERDOS, AJUSTES];

  return (
    <div className="safe-x h-full overflow-y-auto bg-(--color-bg) px-4 pt-4 pb-8">
      <TituloPantalla className="mb-3">Más</TituloPantalla>

      {/*
       * La tarjeta del viaje, con su foto de portada.
       *
       * Era una línea de texto y una barra de progreso: la pantalla que abre
       * el viaje no enseñaba el viaje. La foto sale de la primera parada que
       * tenga una, que en un viaje montado son casi todas.
       */}
      <div className="mb-5 overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
        {/* El nombre del viaje abre el selector: "Más" está a un toque desde
            cualquier pantalla, así que cambiar de viaje queda en dos. */}
        <button
          onClick={() => openModal({ type: "trip-switcher" })}
          aria-label={`Viaje actual: ${trip.name}. Cambiar de viaje`}
          className={portada ? "relative block w-full text-left" : "flex w-full items-center gap-2 p-4 pb-0 text-left"}
        >
          {portada ? (
            <>
              <Foto src={portada} alt="" className="acercamiento-lento h-28 w-full object-cover lg:h-44" />
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3 pt-10">
                <Compass size={17} className="shrink-0 text-white" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-white">{trip.name}</span>
                <ChevronsUpDown size={16} className="shrink-0 text-white/80" aria-hidden="true" />
              </span>
            </>
          ) : (
            <>
              <Compass size={18} className="shrink-0 text-(--color-link)" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{trip.name}</span>
              <ChevronsUpDown size={16} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="p-4 pt-3">
        <div className="h-2 overflow-hidden rounded-full bg-(--color-surface-muted)">
          <div className="barra-llena h-full rounded-full bg-(--color-progress) transition-all" style={{ width: `${stats.progressPercentage}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-(--color-text-muted)">
          <span>{stats.progressPercentage}% completado</span>
          <span>{stats.visitedStops}/{stats.totalStops} paradas</span>
          <span>{formatEUR(stats.spentEUR)} de {formatEUR(stats.budgetEUR)}</span>
        </div>
        </div>
      </div>

      {/*
       * Cada grupo es una rejilla de tarjetas, no una lista.
       *
       * Eran veinticinco filas seguidas con su explicación debajo: se leían
       * como un índice y había que recorrerlas enteras para encontrar algo.
       * En tarjetas, el icono y el nombre se ven de un vistazo y cada grupo
       * ocupa una o dos filas.
       */}
      {grupos.map((group) => (
        <section key={group.title} className="revela mb-6">
          <h2 className="mb-2.5 px-1 text-base font-extrabold text-(--color-text) lg:text-lg">{group.title}</h2>
          <Rejilla items={group.items} color={group.color} alAbrir={navigate} t={t} />
        </section>
      ))}

      <section className="mb-6">
        <button
          onClick={() => setVerTodo((v) => !v)}
          aria-expanded={verTodo}
          className="flex w-full items-center justify-between rounded-(--radius-card) border bg-(--color-surface) px-4 py-3 text-left text-sm font-bold text-(--color-text)"
          style={{ borderColor: "var(--color-border)" }}
        >
          Más herramientas
          <ChevronDown size={18} className={`text-(--color-text-muted) transition-transform ${verTodo ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {verTodo && (
          <div className="aparece-arriba mt-2.5">
            <Rejilla items={HERRAMIENTAS} color="#7c6cf0" alAbrir={navigate} t={t} />
          </div>
        )}
      </section>
    </div>
  );
}
