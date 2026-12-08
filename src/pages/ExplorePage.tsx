import { Logo } from "../components/Logo";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import {
  ArrowLeft,
  Castle,
  Landmark,
  MapPin,
  Mountain,
  Navigation,
  Plus,
  Route,
  Search,
  SlidersHorizontal,
  Trees,
  Umbrella,
  UtensilsCrossed,
  Wine,
  Home,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Vacio } from "../components/Vacio";
import { TarjetaCategoria } from "../features/explore/TarjetaCategoria";
import { TEMAS, TIPOS_DE_VIAJE, contarTema, contarTipo, tipoDe } from "../features/explore/categorias";
import { TarjetaIdea } from "../features/inicio/TarjetaIdea";
import {
  ETIQUETA_TEMA,
  ETIQUETA_TIPO,
  FILTROS_VACIOS,
  filtrarRutas,
  kmDeRuta,
  kmHastaRuta,
  paisesDe,
  type FiltrosExplorar,
} from "../features/explore/filtrarRutas";
import { useLocationStore } from "../stores/useLocationStore";
import { TODAS_LAS_RUTAS } from "../data/routeTemplates.data";
import { StarRatingInput } from "../components/StarRatingInput";
import { BotonResena } from "../features/reviews/BotonResena";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import type { Coordinates, RouteTag, RouteTemplate, RouteTemplateStop, RouteTipo } from "../types";

const ICONO_TEMA: Record<RouteTag, LucideIcon> = {
  costa: Umbrella,
  montaña: Mountain,
  pueblos: Home,
  naturaleza: Trees,
  cultura: Landmark,
  gastronomia: UtensilsCrossed,
  vino: Wine,
  castillos: Castle,
};

/** Un color por tipo de ruta, para distinguirlas de un vistazo en la lista. */
const PORTADA_TIPO: Record<RouteTipo, string> = {
  roadtrip: "linear-gradient(135deg,#1f6fd8,#0c3866)",
  escapada: "linear-gradient(135deg,#f97316,#db2777)",
  ciudad: "linear-gradient(135deg,#7c3aed,#4338ca)",
  tren: "linear-gradient(135deg,#ef4444,#991b1b)",
  "a-pie": "linear-gradient(135deg,#16a34a,#14532d)",
  barco: "linear-gradient(135deg,#06b6d4,#0e5a8a)",
};
import { toISODate } from "../utils/dates";
import { useEnPantalla } from "../hooks/useEnPantalla";
import { useFotoAutomatica } from "../hooks/useFotoAutomatica";
import type { StopCategory } from "../types";

/** Las categorías que dan una buena portada, por delante de una ciudad o un museo. */
const PARA_PORTADA: StopCategory[] = ["pueblo", "paisaje", "playa", "castillo", "naturaleza", "mirador"];

/** Ficha desplegable de una ruta: sus paradas día a día y el botón de copiar. */
function FichaRuta({ ruta, distanciaKm }: { ruta: RouteTemplate; distanciaKm: number | null }) {
  const createTripFromTemplate = useTripStore((s) => s.createTripFromTemplate);
  const addStop = useTripStore((s) => s.addStop);
  const viajeActivo = useTripStore((s) => s.trip.name);
  const openModal = useUIStore((s) => s.openModal);
  const pushToast = useUIStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [abierta, setAbierta] = useState(false);
  const [startDate, setStartDate] = useState(toISODate(new Date()));

  const dias = Array.from({ length: ruta.dayCount }, (_, i) => i + 1);

  /**
   * Añade una parada suelta al viaje que tengas abierto, sin copiar la ruta
   * entera. El día lo eliges tú: la ruta del catálogo y tu viaje casi nunca
   * tienen los mismos días.
   */
  function anadirSuelta(parada: RouteTemplateStop) {
    openModal({
      type: "day-picker",
      title: `Añadir ${parada.name}`,
      message: `Se añadirá a "${viajeActivo}". ¿A qué día?`,
      onPick: (dayId) => {
        addStop(dayId, {
          name: parada.name,
          category: parada.category,
          coordinates: parada.coordinates,
          shortDescription: parada.shortDescription,
          recommendedDurationMinutes: parada.recommendedDurationMinutes,
        });
        pushToast(`${parada.name} añadida a tu itinerario.`, "success");
      },
    });
  }

  function copiar() {
    createTripFromTemplate(ruta, startDate);
    pushToast(`"${ruta.name}" copiada a tus viajes. Edítala a tu gusto.`, "success");
    navigate("/viaje");
  }

  /*
   * La portada, con foto de verdad.
   *
   * Para una ciudad, la de la propia ciudad. Para un road trip, la de su
   * primera parada con paisaje —un pueblo, una playa, un castillo— antes que
   * la de la capital de la que se sale. Sólo se busca cuando la tarjeta
   * asoma por pantalla: son más de cien y pedirlas todas al entrar no tiene
   * sentido. Si no hay foto se queda el color de siempre.
   */
  const [refTarjeta, enPantalla] = useEnPantalla<HTMLLIElement>();
  const paradaPortada = ruta.stops.find((s) => PARA_PORTADA.includes(s.category)) ?? ruta.stops[0];
  const foto = useFotoAutomatica(
    paradaPortada
      ? ruta.tipo === "ciudad"
        ? { nombre: ruta.name.replace(/ en \d+ días?$/, ""), coordinates: paradaPortada.coordinates }
        : { nombre: paradaPortada.name, coordinates: paradaPortada.coordinates, category: paradaPortada.category }
      : undefined,
    enPantalla,
  );
  const [fotoRota, setFotoRota] = useState(false);

  const km = kmDeRuta(ruta);
  const tipo = ruta.tipo ?? "roadtrip";
  const IconoPortada = ICONO_TEMA[ruta.tags?.[0] ?? "naturaleza"] ?? Mountain;

  return (
    <li
      ref={refTarjeta}
      className="levanta revela overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)"
      // Las tarjetas que no están a la vista no se maquetan ni se pintan
      // hasta que se llega a ellas: con más de cien, es lo que hace que la
      // lista abra y se desplace sin tirones.
      style={{ borderColor: "var(--color-border)", contentVisibility: "auto", containIntrinsicSize: "auto 250px" }}
    >
      <button onClick={() => setAbierta((v) => !v)} className="w-full text-left" aria-expanded={abierta}>
        {/* Portada de color con el tema de la ruta: las tarjetas eran solo
            texto y todas parecían la misma. */}
        <div className={`relative flex items-end justify-between overflow-hidden p-3.5 ${foto && !fotoRota ? "h-36" : "h-24"}`} style={{ background: PORTADA_TIPO[tipo] }}>
          <IconoPortada size={64} strokeWidth={1.25} className="absolute -right-2 -top-2 text-white/20" aria-hidden="true" />
          {foto && !fotoRota && (
            <>
              <img src={foto} alt="" loading="lazy" decoding="async" onError={() => setFotoRota(true)} className="absolute inset-0 h-full w-full object-cover" />
              {/* Un velo abajo para que las dos etiquetas se lean sobre cualquier foto. */}
              <span className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" aria-hidden="true" />
            </>
          )}
          <span className="relative rounded-full bg-black/25 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">{ETIQUETA_TIPO[tipo]}</span>
          <span className="relative rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-(--color-text)">
            {ruta.dayCount} {ruta.dayCount === 1 ? "día" : "días"}
          </span>
        </div>

        <div className="p-4 pb-3">
          <p className="text-xs font-medium uppercase tracking-wide text-(--color-link)">
            {ruta.region}
            {ruta.country && ruta.country !== ruta.region ? ` · ${ruta.country}` : ""}
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-(--color-text)">{ruta.name}</h2>
          <p className={`mt-1.5 text-sm leading-relaxed text-(--color-text-muted) ${abierta ? "" : "line-clamp-2"}`}>{ruta.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-(--color-text-muted)">
            <span className="flex items-center gap-1.5">
              <MapPin size={14} aria-hidden="true" /> {ruta.stops.length} paradas
            </span>
            {km > 0 && (
              <span className="flex items-center gap-1.5" title="En línea recta entre paradas; por carretera serán más">
                <Route size={14} aria-hidden="true" /> ~{km.toLocaleString("es-ES")} km
              </span>
            )}
            {distanciaKm != null && (
              <span className="flex items-center gap-1.5 font-medium text-(--color-link)">
                <Navigation size={14} aria-hidden="true" /> a {Math.round(distanciaKm).toLocaleString("es-ES")} km
              </span>
            )}
          </div>
          {ruta.tags && ruta.tags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {ruta.tags.map((t) => (
                <span key={t} className="rounded-full bg-(--color-surface-muted) px-2.5 py-0.5 text-xs text-(--color-text-muted)">
                  {ETIQUETA_TEMA[t]}
                </span>
              ))}
            </div>
          )}
        </div>
      </button>

      {abierta && (
        <div className="mx-4 mb-4 border-t pt-3" style={{ borderColor: "var(--color-border)" }}>
          {/* Puntuar y reseñar van dentro del desplegable: en la tarjeta
              cerrada las estrellas se comían un tercio del espacio. */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="shrink-0 whitespace-nowrap text-xs text-(--color-text-muted)">Puntúa esta ruta</span>
            <StarRatingInput tipo="route" targetId={ruta.id} nombre={ruta.name} size={19} etiqueta={false} />
          </div>
          <div className="mb-3">
            <BotonResena tipo="route" targetId={ruta.id} nombre={ruta.name} />
          </div>

          {dias.map((dia) => (
            <div key={dia} className="mb-3">
              <p className="text-xs font-semibold uppercase text-(--color-text-muted)">Día {dia}</p>
              {/* Un día sin parada es a propósito: un segundo día en Tokio,
                  o una etapa a pie que acaba en un refugio. */}
              {!ruta.stops.some((s) => s.dayIndex === dia) && (
                <p className="mt-1 py-1.5 text-sm text-(--color-text-muted)">{tipo === "a-pie" ? "Etapa de montaña: se duerme en un refugio." : "Día libre para quedarse en el sitio anterior."}</p>
              )}
              <ul className="mt-1">
                {ruta.stops
                  .filter((s) => s.dayIndex === dia)
                  .map((s) => (
                    <li key={s.name} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="min-w-0 flex-1 text-sm text-(--color-text)">
                        <span className="font-medium">{s.name}</span>
                        <span className="text-(--color-text-muted)"> · {s.recommendedDurationMinutes} min</span>
                        {s.shortDescription && <span className="block text-xs leading-snug text-(--color-text-muted)">{s.shortDescription}</span>}
                      </span>
                      <button
                        onClick={() => anadirSuelta(s)}
                        aria-label={`Añadir ${s.name} a ${viajeActivo}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-(--color-link)"
                        style={{ borderColor: "var(--color-border)" }}
                      >
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}

          <label className="mt-2 block text-xs text-(--color-text-muted)">
            Primer día del viaje
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-(--radius-control) border bg-(--color-bg) px-3 py-2.5 text-sm text-(--color-text)"
              style={{ borderColor: "var(--color-border)" }}
            />
          </label>

          <button
            onClick={copiar}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-(--radius-control) boton-brillo bg-(--color-navigation) py-3 text-sm font-medium text-white transition-transform active:scale-[0.98]"
          >
            <Plus size={17} aria-hidden="true" /> Copiar a mis viajes
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Catálogo de rutas prehechas. Copiar una crea un viaje propio: la ruta del
 * catálogo queda intacta y la copia se edita como cualquier otro viaje.
 */
export function ExplorePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestSinglePosition = useLocationStore((s) => s.requestSinglePosition);
  const pushToast = useUIStore((s) => s.pushToast);
  const [ubicacion, setUbicacion] = useState<Coordinates | null>(null);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const [verFiltros, setVerFiltros] = useState(false);

  // Los filtros viven en la URL: al abrir una ruta y volver, siguen puestos.
  const filtros: FiltrosExplorar = {
    texto: params.get("q") ?? FILTROS_VACIOS.texto,
    tipo: (params.get("tipo") as FiltrosExplorar["tipo"]) ?? FILTROS_VACIOS.tipo,
    duracion: (params.get("dias") as FiltrosExplorar["duracion"]) ?? FILTROS_VACIOS.duracion,
    tema: (params.get("tema") as FiltrosExplorar["tema"]) ?? FILTROS_VACIOS.tema,
    pais: params.get("pais") ?? FILTROS_VACIOS.pais,
    orden: (params.get("orden") as FiltrosExplorar["orden"]) ?? FILTROS_VACIOS.orden,
  };
  const CLAVE: Record<keyof FiltrosExplorar, string> = { texto: "q", tipo: "tipo", duracion: "dias", tema: "tema", pais: "pais", orden: "orden" };

  function cambiar<K extends keyof FiltrosExplorar>(clave: K, valor: FiltrosExplorar[K]) {
    const siguiente = new URLSearchParams(params);
    if (valor === FILTROS_VACIOS[clave]) siguiente.delete(CLAVE[clave]);
    else siguiente.set(CLAVE[clave], String(valor));
    setParams(siguiente, { replace: true });
  }

  async function ordenarPorCercania() {
    if (filtros.orden === "cerca") {
      cambiar("orden", "recomendadas");
      return;
    }
    setBuscandoUbicacion(true);
    const posicion = ubicacion ?? (await requestSinglePosition());
    setBuscandoUbicacion(false);
    if (!posicion) {
      pushToast("No se pudo saber dónde estás. Revisa el permiso de ubicación.", "error");
      return;
    }
    setUbicacion(posicion);
    cambiar("orden", "cerca");
  }

  const paises = useMemo(() => paisesDe(TODAS_LAS_RUTAS), []);
  // Sin memo: son unas ciento cuarenta rutas y filtrarlas cuesta menos que comparar dependencias.
  const rutas = filtrarRutas(TODAS_LAS_RUTAS, filtros, ubicacion);
  const hayFiltros = params.toString() !== "" && !(params.size === 1 && params.has("orden"));
  // Los filtros que viven detrás del botón "Filtros", para enseñar cuántos hay puestos.
  const finosActivos = [filtros.duracion !== "todas", filtros.pais !== "todos", filtros.orden !== "recomendadas"].filter(Boolean).length;

  return (
    <div className="h-full overflow-y-auto bg-(--color-bg) pb-10">
      {/* Cabecera azul con el buscador, como la de resultados de una web de
          reservas: arriba qué buscas, debajo los filtros y la lista. */}
      <header className="cabecera-marca safe-x relative overflow-hidden rounded-b-[28px] bg-(--color-brand) pb-6 pt-[calc(env(safe-area-inset-top)+12px)] text-white">
        <span className="luz-cabecera luz-1" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate("/viajes")} aria-label="Volver a mis viajes" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/12 active:bg-white/15 lg:hidden">
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
            <Link to="/viajes" aria-label="Easy Travel: ir al inicio" className="hidden lg:block">
              <Logo />
            </Link>
          </div>
          <EnlacesEscritorio />
        </div>
        <h1 className="aparece-arriba relative mt-3 text-[1.75rem] font-extrabold leading-tight lg:mt-8 lg:text-4xl lg:tracking-tight">Explorar rutas</h1>
        <p className="aparece-arriba relative mt-1 text-sm text-white/80 lg:text-lg" style={{ animationDelay: "60ms" }}>
          {TODAS_LAS_RUTAS.length} rutas ya montadas. Cópialas a tus viajes y cámbialas a tu gusto.
        </p>

        {/* Buscador, con el borde ámbar de la portada */}
        <label className="aparece-arriba relative mt-4 block lg:mt-6" style={{ animationDelay: "120ms" }}>
          <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#56606d]" aria-hidden="true" />
          <input
            type="search"
            value={filtros.texto}
            onChange={(e) => cambiar("texto", e.target.value)}
            placeholder="Busca un sitio, región o país"
            aria-label="Buscar rutas"
            className="w-full rounded-2xl border-[3px] border-(--color-accent) bg-white py-3.5 pl-12 pr-4 text-base text-[#15202e] shadow-lg placeholder:text-[#56606d] lg:py-4"
            style={{ outline: "none" }}
          />
        </label>
      </header>

      <div className="safe-x mt-5 lg:mt-8">
        {/*
         * Tipos de viaje y temas en tarjetas, no en filas de botones.
         *
         * Eran tres filas de chips, dos desplegables y la lista: catorce
         * opciones a la vista antes de ver una sola ruta. Ahora el tipo y el
         * tema son tarjetas con su color, y lo fino (duración, país, orden)
         * espera detrás de "Filtros".
         */}
        <Seccion titulo="¿Qué tipo de viaje?">
          <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-6 lg:gap-4">
            {TIPOS_DE_VIAJE.map((t) => (
              <TarjetaCategoria
                key={t.id}
                categoria={t}
                cuenta={contarTipo(TODAS_LAS_RUTAS, t.id)}
                activa={filtros.tipo === t.id}
                grande
                alPulsar={() => cambiar("tipo", filtros.tipo === t.id ? "todas" : t.id)}
              />
            ))}
          </div>
        </Seccion>

        <Seccion titulo="¿Qué te apetece?">
          <div className="grid grid-cols-4 gap-2 lg:grid-cols-8 lg:gap-3">
            {TEMAS.map((t) => (
              <TarjetaCategoria
                key={t.id}
                categoria={t}
                cuenta={contarTema(TODAS_LAS_RUTAS, t.id)}
                activa={filtros.tema === t.id}
                alPulsar={() => cambiar("tema", filtros.tema === t.id ? "todos" : t.id)}
              />
            ))}
          </div>
        </Seccion>

        {/* Lo fino, recogido. Se abre solo si ya hay alguno puesto. */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setVerFiltros((v) => !v)}
            aria-expanded={verFiltros || finosActivos > 0}
            className="flex items-center gap-2 rounded-(--radius-control) border bg-(--color-surface) px-3.5 py-2 text-sm font-semibold text-(--color-text) shadow-(--shadow-card) transition-colors hover:border-(--color-navigation)"
          >
            <SlidersHorizontal size={16} aria-hidden="true" /> Filtros
            {finosActivos > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-(--color-navigation) px-1 text-xs font-bold text-white">{finosActivos}</span>}
          </button>
          {hayFiltros && (
            <button onClick={() => setParams(new URLSearchParams(), { replace: true })} className="flex items-center gap-1 px-2 text-sm font-semibold text-(--color-link)">
              <X size={15} aria-hidden="true" /> Quitar filtros
            </button>
          )}
        </div>

        {(verFiltros || finosActivos > 0) && (
          <div className="aparece mt-3 rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card)">
            <FilaChips etiqueta="Duración">
              {(["todas", "1", "2-3", "4-5", "6+"] as const).map((d) => (
                <Chip key={d} activo={filtros.duracion === d} onClick={() => cambiar("duracion", d)}>
                  {d === "todas" ? "Cualquiera" : d === "1" ? "1 día" : `${d} días`}
                </Chip>
              ))}
            </FilaChips>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              <select
                value={filtros.pais}
                onChange={(e) => cambiar("pais", e.target.value)}
                aria-label="País"
                className="min-w-0 rounded-(--radius-control) border bg-(--color-surface) px-3 py-2.5 text-sm text-(--color-text)"
              >
                <option value="todos">Todos los países</option>
                {paises.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={filtros.orden === "cerca" ? "cerca" : filtros.orden}
                onChange={(e) => {
                  const valor = e.target.value as FiltrosExplorar["orden"];
                  if (valor === "cerca") void ordenarPorCercania();
                  else cambiar("orden", valor);
                }}
                aria-label="Ordenar"
                className="min-w-0 rounded-(--radius-control) border bg-(--color-surface) px-3 py-2.5 text-sm text-(--color-text)"
              >
                <option value="recomendadas">Recomendadas</option>
                <option value="cortas">Más cortas</option>
                <option value="largas">Más largas</option>
                <option value="cerca">{buscandoUbicacion ? "Buscando dónde estás…" : "Más cerca de mí"}</option>
              </select>
            </div>
          </div>
        )}

        {hayFiltros ? (
          <>
            <p className="mb-3 mt-7 text-lg font-extrabold text-(--color-text) lg:text-xl">{rutas.length === 1 ? "1 ruta" : `${rutas.length} rutas`}</p>
            {rutas.length === 0 ? (
              <Vacio
                icon={Search}
                titulo="Ninguna ruta encaja"
                texto="Prueba con menos filtros, o pídele al generador una ruta a medida para ese sitio."
                accion={{ etiqueta: "Crear una a medida", onClick: () => navigate("/crear") }}
              />
            ) : (
              <ul className="grid items-start gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3">
                {rutas.map((ruta) => (
                  <FichaRuta key={ruta.id} ruta={ruta} distanciaKm={filtros.orden === "cerca" && ubicacion ? kmHastaRuta(ruta, ubicacion) : null} />
                ))}
              </ul>
            )}
          </>
        ) : (
          /*
           * Sin nada elegido, las rutas agrupadas por categoría, cada grupo en
           * su carrusel con "Ver todas": se ve de qué hay sin leer 143 fichas.
           */
          <>
            {[...TIPOS_DE_VIAJE.map((t) => ({ clave: "tipo" as const, cat: t, lista: rutas.filter((r) => tipoDe(r) === t.id) })),
              ...TEMAS.map((t) => ({ clave: "tema" as const, cat: t, lista: rutas.filter((r) => r.tags?.includes(t.id)) }))]
              .filter((g) => g.lista.length > 0)
              .map((g) => (
                <Seccion
                  key={`${g.clave}-${g.cat.id}`}
                  titulo={g.cat.etiqueta}
                  icono={g.cat.icono}
                  accion={{ etiqueta: `Ver las ${g.lista.length}`, alPulsar: () => (g.clave === "tipo" ? cambiar("tipo", g.cat.id as RouteTipo) : cambiar("tema", g.cat.id as RouteTag)) }}
                  revela
                >
                  <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 lg:mx-0 lg:px-0 lg:py-1">
                    {g.lista.slice(0, 10).map((r) => (
                      <TarjetaIdea key={r.id} ruta={r} alAbrir={() => cambiar("texto", r.name)} />
                    ))}
                  </div>
                </Seccion>
              ))}
          </>
        )}
      </div>
    </div>
  );
}

function Seccion({
  titulo,
  icono: Icono,
  accion,
  revela = false,
  children,
}: {
  titulo: string;
  icono?: LucideIcon;
  accion?: { etiqueta: string; alPulsar: () => void };
  revela?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${revela ? "revela " : ""}mt-6 first:mt-0 lg:mt-9`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-(--color-text) lg:text-2xl">
          {Icono && <Icono size={20} className="self-center text-(--color-link)" aria-hidden="true" />}
          {titulo}
        </h2>
        {accion && (
          <button onClick={accion.alPulsar} className="control-en-linea shrink-0 text-sm font-semibold text-(--color-link)">
            {accion.etiqueta}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function FilaChips({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={etiqueta} className="mb-2 lg:mb-4">
      <p className="mb-2 hidden text-sm font-bold text-(--color-text) lg:block">{etiqueta}</p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">{children}</div>
    </div>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activo}
      className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm transition-colors lg:px-3 lg:py-1.5 ${
        activo ? "border-(--color-navigation) bg-(--color-navigation) font-medium text-white" : "bg-(--color-surface) text-(--color-text) hover:border-(--color-navigation)"
      }`}
      style={activo ? undefined : { borderColor: "var(--color-border)" }}
    >
      {children}
    </button>
  );
}
