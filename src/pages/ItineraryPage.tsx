import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { BedDouble, Clock, MapPinned, Plus, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TarjetaHoy } from "../features/itinerary/TarjetaHoy";
import { TituloPantalla } from "../components/TituloPantalla";
import { useDaySwipe } from "../hooks/useDaySwipe";
import { DayHeader } from "../features/itinerary/DayHeader";
import { TarjetaDormirHoy } from "../features/itinerary/TarjetasHotel";
import { FilteredStopList } from "../features/itinerary/FilteredStopList";
import { AvisoDuracion } from "../features/itinerary/AvisoDuracion";
import { ChipAviso } from "../features/itinerary/ChipAviso";
import { LocationBreak } from "../features/itinerary/LocationBreak";
import { SortableStopCard } from "../features/itinerary/SortableStopCard";
import { AvisoTiempo } from "../features/itinerary/AvisoTiempo";
import { toISODate } from "../utils/dates";
import { nochesPorDia, nochesSinAlojamiento } from "../features/itinerary/alojamiento";
import { useDayClosures } from "../hooks/useDayClosures";
import { useStopsOfDay } from "../hooks/useStopsOfDay";
import { useTripStore } from "../stores/useTripStore";
import type { ISODate, Stop, StopCategory } from "../types";
import { useUIStore } from "../stores/useUIStore";
import { SEED_TRIP } from "../data/trip.data";
import { haversineDistanceMeters } from "../utils/geo";

/**
 * A partir de este salto entre paradas se considera que has cambiado de
 * localidad. 2 km deja juntas las paradas de un mismo casco urbano —
 * catedral, plaza, mirador— y separa pueblos y ciudades distintas.
 */
const DISTANCIA_OTRA_LOCALIDAD_M = 2000;

export function ItineraryPage() {
  const days = useTripStore((s) => s.trip.days);
  const [params] = useSearchParams();
  /*
   * Abre en el día de hoy, no en el primero.
   *
   * La app ya sabía qué día del viaje es hoy —`sincronizarDiaDeHoy` lo guarda
   * al arrancar— pero esta pantalla lo ignoraba y empezaba siempre por el
   * día 1. Estando de viaje, eso es abrir el itinerario por donde ya has
   * pasado y tener que buscar dónde estás. Se vio al poner la tarjeta de Hoy:
   * decía "Día 2 de 4" con el chip del Día 1 marcado justo debajo.
   *
   * Fuera de las fechas del viaje no hay día de hoy, y entonces sí manda el
   * primero.
   */
  const [diaElegido, setActiveDayId] = useState(() => {
    // "Prepara tu viaje" enlaza con ?dia= al primer día sin sitios.
    const pedido = params.get("dia");
    if (pedido && days.some((d) => d.id === pedido)) return pedido;
    const hoy = toISODate(new Date());
    return (days.find((d) => d.date === hoy) ?? days[0]).id;
  });
  // El día marcado puede dejar de existir sin pasar por aquí: al deshacer, o
  // al restaurar la ruta estando en un día añadido a mano. Antes eso tiraba
  // la pantalla entera; ahora se cae al primero.
  const activeDay = days.find((d) => d.id === diaElegido) ?? days[0];
  const activeDayId = activeDay.id;
  const stops = useStopsOfDay(activeDayId);
  const reorderStopsInDay = useTripStore((s) => s.reorderStopsInDay);
  const restoreOriginalRoute = useTripStore((s) => s.restoreOriginalRoute);
  const esViajeDeFabrica = useTripStore((s) => s.trip.id === SEED_TRIP.id);
  const undo = useTripStore((s) => s.undo);
  const canUndo = useTripStore((s) => s.canUndo());
  const pushSnapshot = useTripStore((s) => s.pushSnapshot);
  const openModal = useUIStore((s) => s.openModal);
  const stopsDelViaje = useTripStore((s) => s.stopsById);
  const faltaHotelHoy = nochesSinAlojamiento(nochesPorDia(days, stopsDelViaje)).some((n) => n.dayId === activeDayId);
  const addDay = useTripStore((s) => s.addDay);
  const hayBiblioteca = useTripStore((s) => s.places.length > 0);
  const pushToast = useUIStore((s) => s.pushToast);

  // Las tarjetas del Resumen ("4 estadios") enlazan aquí con ?categoria=, y
  // entonces esto deja de ser la vista por días: enseña esas paradas
  // concretas, que están repartidas por todo el viaje.
  const categoria = params.get("categoria");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // La dirección del último cambio decide por qué lado entra el día nuevo.
  // Vale igual deslizando que tocando un chip: saltar del día 1 al 4 entra
  // por la derecha, como si hubieras avanzado.
  const [direccion, setDireccion] = useState<"izquierda" | "derecha">("derecha");

  const cambiarDia = (id: string) => {
    if (id === activeDayId) return;
    const antes = days.findIndex((d) => d.id === activeDayId);
    const despues = days.findIndex((d) => d.id === id);
    setDireccion(despues > antes ? "derecha" : "izquierda");
    setActiveDayId(id);
  };

  const irA = (salto: -1 | 1) => {
    const posicion = days.findIndex((d) => d.id === activeDayId);
    const destino = days[posicion + salto];
    if (destino) cambiarDia(destino.id);
  };
  const swipe = useDaySwipe({ onPrev: () => irA(-1), onNext: () => irA(1) });
  const claseEntrada = direccion === "derecha" ? "dia-entra-derecha" : "dia-entra-izquierda";

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = stops.map((s) => s.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    const reordered = [...ids];
    reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, String(active.id));
    pushSnapshot("Antes de reordenar paradas");
    reorderStopsInDay(activeDayId, reordered);
  }

  if (categoria) return <FilteredStopList categoria={categoria as StopCategory} />;

  return (
    /*
     * En el ordenador, dos columnas: a la izquierda lo que sitúa (hoy y los
     * días), a la derecha las paradas del día con su propio desplazamiento.
     * En el móvil sigue siendo una sola columna, en el mismo orden.
     */
    <div className="columnas-escritorio flex h-full flex-col overflow-hidden bg-(--color-bg) lg:mx-auto lg:grid lg:w-full lg:max-w-[calc(var(--ancho-contenido)+4rem)] lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8 lg:px-8">
      <div className="safe-x flex items-center justify-between px-4 pt-4 lg:col-start-1 lg:row-start-1 lg:pt-6">
        <TituloPantalla>Itinerario</TituloPantalla>
        <div className="flex gap-2">
          {canUndo && (
            <button onClick={undo} className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium" style={{ borderColor: "var(--color-border)" }}>
              <RotateCcw size={13} aria-hidden="true" /> Deshacer
            </button>
          )}
          {/* Sólo el viaje que trae la app tiene una ruta original a la que
              volver. En uno creado por ti el botón no tenía nada que restaurar. */}
          {esViajeDeFabrica && (
            <button
              onClick={() => openModal({ type: "confirm", title: "Restaurar ruta original", message: "Se perderán los cambios manuales del itinerario. Tus gastos, notas y fotos no se tocan. ¿Continuar?", onConfirm: restoreOriginalRoute })}
              className="rounded-full border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: "var(--color-border)" }}
            >
              Restaurar original
            </button>
          )}
        </div>
      </div>

      {/* Arriba del todo y sólo durante el viaje: es lo que se viene a mirar
          estando en la carretera, y fuera de esas fechas no dice nada. El
          margen lo lleva la propia tarjeta, para que los días no lo pierdan
          los días que no se dibuja. */}
      <div className="safe-x px-4 lg:col-start-1 lg:row-start-2">
        <TarjetaHoy onIrAlDia={cambiarDia} />
      </div>

      <div className="safe-x mt-3 flex gap-2 overflow-x-auto px-4 pb-2 scrollbar-none lg:col-start-1 lg:row-start-3 lg:flex-wrap lg:content-start lg:self-start lg:overflow-visible">
        {days.map((day) => (
          <button
            key={day.id}
            onClick={() => cambiarDia(day.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap ${day.id === activeDayId ? "bg-(--color-navigation) text-white border-(--color-navigation)" : "bg-(--color-surface) hover:border-(--color-navigation)"}`}
            style={day.id !== activeDayId ? { borderColor: "var(--color-border)" } : undefined}
          >
            Día {day.index + 1}
          </button>
        ))}

        {/*
         * Alargar el viaje un día.
         *
         * `addDay` estaba en el almacén desde siempre pero no lo llamaba nadie:
         * no había forma de añadir un día desde la app. Y un viaje se alarga
         * sobre la marcha — te quedas una noche más en un sitio que ha gustado
         * — justo cuando ya no estás delante del ordenador.
         *
         * El día nuevo hereda la fecha siguiente a la última y la fecha de fin
         * del viaje se mueve con él.
         */}
        <button
          onClick={() => {
            addDay();
            pushToast(`Día ${days.length + 1} añadido. El viaje termina un día más tarde.`, "success");
          }}
          aria-label="Añadir un día al final del viaje"
          className="control-compacto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-(--color-text-muted)"
          style={{ borderColor: "var(--color-border)" }}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>

      {/*
       * La cabecera del día y los avisos van DENTRO del contenedor que hace
       * scroll, como en el Diario. Antes estaban fuera y se quedaban fijos:
       * con el tiempo, el alojamiento y los horarios a la vez se comían media
       * pantalla y a las paradas no les quedaba sitio.
       *
       * key: al cambiar de día React monta esto de nuevo y la animación se
       * reproduce; sin la key el contenido cambiaría sin animarse.
       *
       * El gesto ignora lo que empiece sobre un botón o el asa de arrastrar,
       * para no competir con el reordenado de paradas.
       */}
      <div key={activeDay.id} className={`safe-x mt-2 flex-1 space-y-2 overflow-y-auto px-4 pb-24 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:min-h-0 lg:pt-6 ${claseEntrada}`} style={{ touchAction: "pan-y" }} {...swipe}>
        <div>
          <DayHeader day={activeDay} totalDays={days.length} onEliminado={setActiveDayId} />
          {/*
           * Los cuatro avisos del día en una misma fila, y lo que no cabe pasa
           * a la siguiente.
           *
           * Cada uno ocupaba su propia tira gris a lo ancho: entre los cuatro
           * se comían 170 px y al abrir el itinerario se veía una parada y
           * media. Los que no tienen nada malo que decir son pastillas y
           * comparten línea; el que sí — lluvia, una noche sin hotel, un día
           * que no cabe — se declara `w-full` y se queda solo con su
           * explicación y sus botones.
           *
           * Las horas del día, además, no son el número de paradas: nueve
           * sitios del casco viejo de Bilbao caben en una mañana andando y
           * doce entre Gaztelugatxe y Hondarribia no caben en un día.
           */}
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <AvisoDuracion stops={stops} />
            <AvisoTiempo fecha={activeDay.date} stops={stops} />
            <AvisoAlojamiento activeDayId={activeDayId} />
            <AvisoCierres stops={stops} fecha={activeDay.date} />
          </div>
          {/* Sin hotel esa noche: arriba y bien grande, no al final de la lista. */}
          {faltaHotelHoy && stops.length > 0 && <TarjetaDormirHoy dayId={activeDayId} numeroDia={activeDay.index + 1} />}
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            {stops.map((stop, indice) => {
              // Un salto grande respecto a la parada anterior significa que
              // cambias de localidad: se marca para que no parezca todo el
              // mismo sitio. Por debajo del umbral son paradas del mismo
              // pueblo o ciudad y no interesa cortar la lista.
              const anterior = indice > 0 ? stops[indice - 1] : null;
              const salto = anterior ? haversineDistanceMeters(anterior.coordinates, stop.coordinates) : 0;
              return (
                <div key={stop.id}>
                  {salto >= DISTANCIA_OTRA_LOCALIDAD_M && <LocationBreak metros={salto} stopId={stop.id} />}
                  <SortableStopCard stop={stop} />
                </div>
              );
            })}
          </SortableContext>
        </DndContext>

        {stops.length === 0 ? (
          /* Un día vacío dice qué hacer, en vez de enseñar dos botones sueltos
             debajo de la tarjeta del hotel: primero qué ver, luego dónde dormir. */
          <div className="aparece-arriba rounded-(--radius-card) border-2 border-dashed bg-(--color-surface) p-5 text-center" style={{ borderColor: "var(--color-border)" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-(--color-brand-soft) text-(--color-link)">
              <MapPinned size={22} aria-hidden="true" />
            </span>
            <p className="mt-3 text-base font-bold text-(--color-text)">¿Qué vais a ver el día {activeDay.index + 1}?</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-(--color-text-muted)">
              Busca un museo, un pueblo, un restaurante… Se añade a este día y luego lo reordenas arrastrando.
            </p>
            <div className="mx-auto mt-4 flex max-w-sm flex-col gap-2">
              <button
                onClick={() => openModal({ type: "stop-editor", stopId: null, dayId: activeDayId })}
                className="boton-brillo flex items-center justify-center gap-1.5 rounded-(--radius-control) bg-(--color-navigation) py-3 text-sm font-bold text-white shadow-(--shadow-card)"
              >
                <Search size={16} aria-hidden="true" /> Buscar un sitio
              </button>
              {hayBiblioteca && (
                <button
                  onClick={() => openModal({ type: "place-library", dayId: activeDayId })}
                  className="flex items-center justify-center gap-1.5 rounded-(--radius-control) border py-3 text-sm font-semibold text-(--color-link)"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <MapPinned size={16} aria-hidden="true" /> De tus lugares guardados
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Dos vías de alta: buscar un lugar nuevo o elegir de la biblioteca. */
          <div className={`grid gap-2 ${hayBiblioteca ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              onClick={() => openModal({ type: "stop-editor", stopId: null, dayId: activeDayId })}
              className="flex items-center justify-center gap-1.5 rounded-(--radius-card) bg-(--color-navigation) py-3 text-sm font-semibold text-white shadow-(--shadow-card)"
            >
              <Plus size={16} aria-hidden="true" /> Añadir un sitio
            </button>
            {hayBiblioteca && (
              <button
                onClick={() => openModal({ type: "place-library", dayId: activeDayId })}
                className="flex items-center justify-center gap-1.5 rounded-(--radius-card) border border-dashed py-3 text-sm font-medium text-(--color-link)"
                style={{ borderColor: "var(--color-navigation)" }}
              >
                <MapPinned size={16} aria-hidden="true" /> De la biblioteca
              </button>
            )}
          </div>
        )}

        {faltaHotelHoy && stops.length === 0 && <TarjetaDormirHoy dayId={activeDayId} numeroDia={activeDay.index + 1} />}

      </div>
    </div>
  );
}

/**
 * Aviso de paradas que estarían cerradas el día que las tienes puestas.
 *
 * Sólo avisa de lo que se sabe con certeza. Comprobar los horarios que faltan
 * es un botón aparte: son tantas peticiones a OpenStreetMap como paradas tenga
 * el día, y eso no se lanza sin que lo pidas.
 */
function AvisoCierres({ stops, fecha }: { stops: Stop[]; fecha: ISODate }) {
  const { cerradas, cerradasALaLlegada, sinComprobar, sinHorario, comprobando, progreso, comprobar } = useDayClosures(stops, fecha);

  if (cerradas.length === 0 && cerradasALaLlegada.length === 0 && sinComprobar === 0 && sinHorario === 0) return null;

  // Nada cerrado: lo único que queda es la invitación a comprobar horarios, y
  // eso es un botón pequeño, no una tira a lo ancho.
  if (cerradas.length === 0 && cerradasALaLlegada.length === 0 && !comprobando && sinComprobar > 0) {
    return (
      <ChipAviso icon={Clock} onClick={comprobar}>
        Comprobar {sinComprobar} {sinComprobar === 1 ? "horario" : "horarios"}
      </ChipAviso>
    );
  }

  return (
    <div className="w-full rounded-xl bg-(--color-surface-muted) p-2.5 text-xs text-(--color-text)">
      {cerradas.length > 0 && (
        <div className="flex items-start gap-2">
          <Clock size={15} className="mt-0.5 shrink-0 text-(--color-cancelled)" aria-hidden="true" />
          <p>
            <span className="font-medium">Llegarías cerrado a</span> {cerradas.map((c) => c.nombre).join(", ")}.{" "}
            {cerradas.length === 1 ? "Ese día no abre." : "Ese día no abren."}
          </p>
        </div>
      )}

      {cerradasALaLlegada.length > 0 && (
        <div className={`flex items-start gap-2 ${cerradas.length > 0 ? "mt-2" : ""}`}>
          <Clock size={15} className="mt-0.5 shrink-0 text-(--color-skipped)" aria-hidden="true" />
          <div className="space-y-0.5">
            {cerradasALaLlegada.map((c) => (
              <p key={c.id}>
                <span className="font-medium">{c.nombre}</span>: llegarías hacia las {c.llegada} y estará cerrado
                {c.abreA ? ` (abre a las ${c.abreA})` : ""}.
              </p>
            ))}
            <p className="text-(--color-text-muted)">Calculado saliendo a las 9:00. Cambia el orden o acorta alguna visita.</p>
          </div>
        </div>
      )}

      <div className={cerradas.length > 0 || cerradasALaLlegada.length > 0 ? "mt-2" : ""}>
        {comprobando ? (
          <p className="text-(--color-text-muted)">
            Comprobando horarios… {progreso ? `${progreso.hechas} de ${progreso.total}` : ""}
          </p>
        ) : sinComprobar > 0 ? (
          <button onClick={comprobar} className="font-medium text-(--color-link)">
            Comprobar el horario de {sinComprobar} {sinComprobar === 1 ? "parada" : "paradas"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Dónde duermes ese día, y aviso si alguna noche se quedó sin nada.
 *
 * Un hotel de varias noches está en los datos como una parada repetida en
 * cada día, y en pantalla parecían reservas distintas. Aquí se dice "noche 2
 * de 3" para que se vea que es la misma estancia. Se deduce de lo que ya hay,
 * sin tocar el viaje.
 */
function AvisoAlojamiento({ activeDayId }: { activeDayId: string }) {
  const days = useTripStore((s) => s.trip.days);
  const stopsById = useTripStore((s) => s.stopsById);
  const openModal = useUIStore((s) => s.openModal);

  const noches = nochesPorDia(days, stopsById);
  const hoy = noches.find((n) => n.dayId === activeDayId);
  const sinNada = nochesSinAlojamiento(noches);
  const faltaHoy = sinNada.some((n) => n.dayId === activeDayId);

  const sobrantes = hoy?.sobrantes ?? [];
  if (!hoy?.nombre && !faltaHoy) return null;

  function buscarHotel() {
    // Los hoteles de alrededor, con su ficha y la comparación de precios.
    openModal({ type: "anadir-hotel", dayId: activeDayId });
  }

  /*
   * Una noche sin hotel no es un error.
   *
   * Salía en amarillo y a lo ancho, como si faltara algo por arreglar, y
   * casi nunca falta: es que todavía no se ha decidido si merece la pena
   * quedarse ahí. La app no tiene por qué meter prisa en eso — sólo
   * recordarlo por si acaso y tener a mano el buscador cuando se decida.
   *
   * Lo que sí es un fallo de verdad son dos alojamientos la misma noche: eso
   * significa que uno está en el día que no toca, y ahí sí conviene la tira
   * entera con la explicación.
   */
  if (sobrantes.length === 0) {
    return hoy?.nombre ? (
      <ChipAviso icon={BedDouble} color="var(--color-hotel)">
        {hoy.nombre}
        {hoy.totalNoches > 1 && ` · noche ${hoy.numeroDeNoche}/${hoy.totalNoches}`}
      </ChipAviso>
    ) : // Sin hotel lo dice la tarjeta grande de debajo; aquí sobraría.
    null;
  }

  return (
    <div className="flex w-full items-start gap-2 rounded-xl bg-(--color-surface-muted) p-2.5 text-xs text-(--color-text)">
      {/* Aquí abajo sólo se llega con dos alojamientos la misma noche, que sí
          es un fallo de apuntes: por eso el icono va en ámbar. */}
      <BedDouble size={15} className="mt-0.5 shrink-0 text-(--color-skipped)" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
      {hoy?.nombre ? (
        <p>
          Duermes en <span className="font-medium">{hoy.nombre}</span>
          {hoy.totalNoches > 1 && (
            <span className="text-(--color-text-muted)">
              {" "}
              · noche {hoy.numeroDeNoche} de {hoy.totalNoches}
            </span>
          )}
        </p>
      ) : (
        <button onClick={buscarHotel} className="font-medium text-(--color-link)">
          Buscar hotel para esta noche
        </button>
      )}

      {sobrantes.length > 0 && (
        <p className="text-(--color-skipped)">
          Y también {sobrantes.join(", ")}. Dos alojamientos la misma noche: puede que uno esté en el día que no toca.
        </p>
      )}
      </div>
    </div>
  );
}
