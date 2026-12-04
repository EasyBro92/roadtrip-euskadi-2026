import { useSortable } from "@dnd-kit/sortable";
import { etiquetaParada } from "./etiquetaParada";
import { CSS } from "@dnd-kit/utilities";
import { CalendarArrowDown, Camera, Check, Copy, EyeOff, GripVertical, MoreVertical, Pencil, PenLine, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { useRatingsStore } from "../../stores/useRatingsStore";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import type { Stop } from "../../types";
import { StarRatingInput } from "../../components/StarRatingInput";
import { useAnadirFotos } from "../../hooks/useAnadirFotos";
import { CategoryThumb } from "../../components/CategoryThumb";

/**
 * Tarjeta de parada del itinerario. En móvil solo caben las dos acciones
 * frecuentes (marcar visitada y reordenar); el resto vive en un menú de
 * desbordamiento, como hace Google en sus listas. Antes se apretujaban seis
 * botones en la fila y el nombre de la parada se quedaba sin sitio.
 */
export function SortableStopCard({ stop }: { stop: Stop }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id });
  const updateStop = useTripStore((s) => s.updateStop);
  const deleteStop = useTripStore((s) => s.deleteStop);
  const duplicateStop = useTripStore((s) => s.duplicateStop);
  const moveStopToDay = useTripStore((s) => s.moveStopToDay);
  const setStopVisited = useTripStore((s) => s.setStopVisited);
  const toggleFavorite = useTripStore((s) => s.toggleFavorite);
  const isFavorite = useTripStore((s) => s.isFavorite);
  const openModal = useUIStore((s) => s.openModal);
  const pushToast = useUIStore((s) => s.pushToast);

  const puntuada = useRatingsStore((s) => Boolean(s.valoraciones[`stop:${stop.id}`]));

  const [menuOpen, setMenuOpen] = useState(false);
  // Las fotos se cuelgan de la parada y de su día, para que salgan también
  // en el Diario sin tener que volver a elegirlas.
  const { abrir: abrirFotos, input: inputFotos } = useAnadirFotos({ stopId: stop.id, dayId: stop.dayId });

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : stop.enabled ? 1 : 0.55 };
  const favorite = isFavorite("stop", stop.id);

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-tarjeta-parada=""
      className="levanta relative flex items-center gap-2 rounded-(--radius-card) border bg-(--color-surface) p-2.5 shadow-(--shadow-card)"
    >
      <button
        {...attributes}
        {...listeners}
        aria-label="Reordenar parada"
        className="control-compacto -ml-1 flex h-8 w-6 shrink-0 touch-none items-center justify-center text-(--color-text-muted)"
      >
        <GripVertical size={18} aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        {/*
         * La foto y el texto forman un botón: tocar la fila abre la parada en
         * grande, que es lo que hace cualquier app con una lista. Antes no
         * hacía nada y para ver de qué iba el sitio había que abrir el menú de
         * los tres puntos.
         *
         * Arrastrar sigue siendo cosa del asa de la izquierda, así que tocar y
         * mover no se pisan.
         */}
        <button
          onClick={(e) => {
            // La tarjeta entera, no sólo este botón: la ficha tiene que
            // crecer desde el rectángulo que se ve, no desde el trozo de
            // dentro que responde al toque.
            const tarjeta = e.currentTarget.closest("[data-tarjeta-parada]") ?? e.currentTarget;
            const r = tarjeta.getBoundingClientRect();
            openModal({ type: "ficha-parada", stopId: stop.id, origen: { x: r.x, y: r.y, w: r.width, h: r.height } });
          }}
          className="flex w-full items-center gap-2.5 text-left"
          aria-label={`Abrir ${stop.name}`}
        >
          <CategoryThumb category={stop.category} heroImage={stop.heroImage} lugar={{ nombre: stop.name, coordinates: stop.coordinates }} className="h-16 w-16 rounded-2xl" iconSize={26} />

          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1">
              <span className="truncate text-[15px] font-semibold text-(--color-text)">{stop.name}</span>
              {favorite && <Star size={12} className="shrink-0 text-(--color-gastronomy)" fill="currentColor" aria-hidden="true" />}
            </span>
            <span className="block truncate text-xs text-(--color-text-muted)">
              {etiquetaParada(stop.category)}
              {stop.recommendedDurationMinutes > 0 && <> · {stop.recommendedDurationMinutes} min</>}
              {stop.optional && <> · opcional</>}
              {!stop.enabled && <> · desactivada</>}
            </span>
          </span>
        </button>

        {/*
         * Las estrellas van fuera de ese botón —son botones ellas mismas— y
         * sólo aparecen cuando hay algo que puntuar: al volver de la parada, o
         * si ya la puntuaste. Saliendo en las treinta y siete paradas del
         * viaje, la lista parecía un formulario a medio rellenar.
         */}
        {(stop.visited || puntuada) && (
          <div className="mt-1 flex items-center gap-1.5 pl-[74px]">
            <StarRatingInput tipo="stop" targetId={stop.id} nombre={stop.name} size={15} etiqueta={false} />
            {!puntuada && <span className="whitespace-nowrap text-xs text-(--color-text-muted)">¿Qué tal?</span>}
          </div>
        )}
      </div>

      <button
        aria-label={stop.visited ? "Marcar como pendiente" : "Marcar como visitada"}
        onClick={() => {
          setStopVisited(stop.id, !stop.visited);
          pushToast(stop.visited ? `${stop.name} marcada como pendiente` : `${stop.name} marcada como visitada`, "success");
        }}
        className={`control-compacto flex h-9 w-9 shrink-0 self-start items-center justify-center rounded-full ${stop.visited ? "bg-(--color-completed) text-white" : "border text-(--color-text-muted)"}`}
        style={!stop.visited ? { borderColor: "var(--color-border)" } : undefined}
      >
        <Check size={16} aria-hidden="true" />
      </button>

      <button aria-label="Más opciones" onClick={() => setMenuOpen((v) => !v)} className="control-compacto -mr-0.5 flex h-9 w-7 shrink-0 self-start items-center justify-center text-(--color-text-muted)">
        <MoreVertical size={18} aria-hidden="true" />
      </button>

      {inputFotos}

      {menuOpen && (
        <>
          <button className="fixed inset-0 z-10 cursor-default" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />
          <div
            className="absolute right-2 top-12 z-20 w-52 overflow-hidden rounded-2xl border bg-(--color-surface) py-1 shadow-(--shadow-card)"
            style={{ borderColor: "var(--color-border)" }}
          >
            <MenuItem
              icon={Star}
              label={favorite ? "Quitar de favoritos" : "Añadir a favoritos"}
              onClick={() => {
                toggleFavorite("stop", stop.id);
                setMenuOpen(false);
              }}
            />
            <MenuItem
              icon={Camera}
              label="Hacer o añadir foto"
              onClick={() => {
                setMenuOpen(false);
                abrirFotos();
              }}
            />
            <MenuItem
              icon={PenLine}
              label="Escribir reseña"
              onClick={() => {
                setMenuOpen(false);
                openModal({ type: "review", tipo: "stop", targetId: stop.id, nombre: stop.name });
              }}
            />
            <MenuItem
              icon={Pencil}
              label="Editar parada"
              onClick={() => {
                openModal({ type: "stop-editor", stopId: stop.id, dayId: stop.dayId });
                setMenuOpen(false);
              }}
            />
            <MenuItem
              icon={CalendarArrowDown}
              label="Mover a otro día"
              onClick={() => {
                setMenuOpen(false);
                openModal({
                  type: "day-picker",
                  title: `Mover ${stop.name}`,
                  message: "¿A qué día del viaje?",
                  onPick: (dayId) => {
                    if (dayId === stop.dayId) return;
                    // Al final del día destino: es donde se espera que caiga
                    // algo que llega nuevo, y desde ahí ya se reordena.
                    const destino = useTripStore.getState().trip.days.find((d) => d.id === dayId);
                    moveStopToDay(stop.id, dayId, destino?.stopIds.length ?? 0);
                    pushToast(`${stop.name} movida al día ${destino?.index ?? ""}.`, "success");
                  },
                });
              }}
            />
            <MenuItem
              icon={Copy}
              label="Duplicar"
              onClick={() => {
                duplicateStop(stop.id);
                setMenuOpen(false);
              }}
            />
            <MenuItem
              icon={EyeOff}
              label={stop.enabled ? "Desactivar en la ruta" : "Activar en la ruta"}
              onClick={() => {
                updateStop(stop.id, { enabled: !stop.enabled });
                setMenuOpen(false);
              }}
            />
            <MenuItem
              icon={Trash2}
              label="Eliminar"
              destructive
              onClick={() => {
                setMenuOpen(false);
                // Como en Gmail: se borra al momento y el aviso deja deshacerlo,
                // en vez de preguntar antes cada vez.
                const copia = stop;
                const indice = useTripStore.getState().trip.days.find((d) => d.id === stop.dayId)?.stopIds.indexOf(stop.id) ?? 0;
                deleteStop(stop.id);
                pushToast(`"${copia.name}" eliminada.`, "info", { etiqueta: "Deshacer", alPulsar: () => useTripStore.getState().restaurarParada(copia, indice) });
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, destructive }: { icon: typeof Star; label: string; onClick: () => void; destructive?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm active:bg-(--color-surface-muted) ${destructive ? "text-(--color-cancelled)" : "text-(--color-text)"}`}
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
