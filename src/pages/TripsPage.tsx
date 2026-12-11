import { Logo } from "../components/Logo";
import { TarjetaCategoria } from "../features/explore/TarjetaCategoria";
import { TIPOS_DE_VIAJE, contarTipo } from "../features/explore/categorias";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import { BedDouble, Compass, Sparkles, Download, Map as MapIcon, Plus, Route, Search, Wallet, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { SwipeToDelete } from "../components/SwipeToDelete";
import { TODAS_LAS_RUTAS } from "../data/routeTemplates.data";
import { TarjetaIdea } from "../features/inicio/TarjetaIdea";
import { crearViajeDeEjemplo, NOMBRE_VIAJE_DE_EJEMPLO } from "../features/inicio/viajeDeEjemplo";
import { PilaDeViajes } from "../features/trips/PilaDeViajes";
import { repartirViajes } from "../features/trips/repartirViajes";
import { TarjetaViaje } from "../features/trips/TarjetaViaje";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import type { RouteTemplate } from "../types";
import { toISODate } from "../utils/dates";

/** Formulario mínimo para arrancar un viaje: lo demás se edita ya dentro. */
function NuevoViaje({ onCerrar }: { onCerrar: () => void }) {
  const createTrip = useTripStore((s) => s.createTrip);
  const pushToast = useUIStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(toISODate(new Date()));
  const [dayCount, setDayCount] = useState(3);

  function crear() {
    if (!name.trim()) {
      pushToast("Ponle un nombre al viaje.", "error");
      return;
    }
    createTrip({ name, startDate, dayCount });
    pushToast(`Viaje "${name.trim()}" creado.`, "success");
    onCerrar();
    navigate("/viaje");
    // Antes no se preguntaba por el hotel y la lista salía vacía: se ofrece
    // ya, con los hoteles del primer sitio. "Cerrar" deja hacerlo más tarde.
    if (useTripStore.getState().trip.days.length > 1) {
      useUIStore.getState().openModal({ type: "anadir-hotel", titulo: "¿Dónde dormís la primera noche?" });
    }
  }

  return (
    <div className="rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
      <h2 className="text-sm font-semibold">Nuevo viaje</h2>

      <label className="mt-3 block text-xs text-(--color-text-muted)">
        Nombre
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ruta por la Costa Brava"
          className="mt-1 w-full rounded-(--radius-control) border bg-(--color-bg) px-3 py-2.5 text-sm text-(--color-text)"
          style={{ borderColor: "var(--color-border)" }}
        />
      </label>

      <div className="mt-3 flex gap-2">
        <label className="flex-1 text-xs text-(--color-text-muted)">
          Primer día
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-(--radius-control) border bg-(--color-bg) px-3 py-2.5 text-sm text-(--color-text)"
            style={{ borderColor: "var(--color-border)" }}
          />
        </label>
        <label className="w-24 text-xs text-(--color-text-muted)">
          Días
          <input
            type="number"
            min={1}
            max={60}
            value={dayCount}
            onChange={(e) => setDayCount(Number(e.target.value))}
            className="mt-1 w-full rounded-(--radius-control) border bg-(--color-bg) px-3 py-2.5 text-sm text-(--color-text)"
            style={{ borderColor: "var(--color-border)" }}
          />
        </label>
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={onCerrar} className="flex-1 rounded-full border py-2.5 text-sm font-medium" style={{ borderColor: "var(--color-border)" }}>
          Cancelar
        </button>
        <button onClick={crear} className="flex-1 rounded-(--radius-control) boton-brillo bg-(--color-navigation) py-2.5 text-sm font-medium text-white">
          Crear viaje
        </button>
      </div>
    </div>
  );
}

function demoYaCargada(): boolean {
  try {
    if (localStorage.getItem("demo-cargada")) return true;
    localStorage.setItem("demo-cargada", "1");
  } catch {
    // Sin almacenamiento, se carga cada vez: mejor eso que no enseñarlo.
  }
  return false;
}

/** Unas pocas rutas para inspirarse, siempre las mismas en el mismo día para que no bailen al volver. */
function ideasDelDia(): RouteTemplate[] {
  const roadtrips = TODAS_LAS_RUTAS.filter((r) => (r.tipo ?? "roadtrip") === "roadtrip" && r.stops.length > 0);
  const dia = Math.floor(Date.now() / 86_400_000);
  const desde = roadtrips.length ? dia % roadtrips.length : 0;
  return [...roadtrips.slice(desde), ...roadtrips.slice(0, desde)].slice(0, 8);
}

function Seccion({ titulo, accion, children }: { titulo: string; accion?: { etiqueta: string; alPulsar: () => void }; children: React.ReactNode }) {
  return (
    <section className="revela mt-7 lg:mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-tight text-(--color-text) lg:text-2xl">{titulo}</h2>
        {accion && (
          <button onClick={accion.alPulsar} className="control-en-linea text-sm font-semibold text-(--color-link)">
            {accion.etiqueta}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/**
 * La pantalla de inicio de la app, al estilo de la portada de Booking.
 *
 * Una cabecera azul con el buscador rodeado de amarillo —lo primero que ves
 * y lo que más se usa—, accesos rápidos debajo, y luego tus viajes por
 * secciones: el que tienes en marcha con atajos a sus pantallas, los
 * próximos, ideas de rutas para el siguiente y los que ya hiciste.
 *
 * Es también la pantalla a la que se vuelve desde dentro de cualquier
 * viaje, con el botón de inicio de la barra de arriba.
 */
export function TripsPage() {
  const listTrips = useTripStore((s) => s.listTrips);
  const switchTrip = useTripStore((s) => s.switchTrip);
  const deleteTrip = useTripStore((s) => s.deleteTrip);
  const openModal = useUIStore((s) => s.openModal);
  const pushToast = useUIStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [creando, setCreando] = useState(false);
  const [ideas] = useState(ideasDelDia);
  const [cargandoEjemplo, setCargandoEjemplo] = useState(false);
  const [params] = useSearchParams();
  const trips = listTrips();
  const hayEjemplo = trips.some((t) => t.name === NOMBRE_VIAJE_DE_EJEMPLO);
  const { activo, proximos, terminados } = repartirViajes(trips, toISODate(new Date()));

  function abrir(id: string, activo: boolean, destino = "/viaje") {
    if (!activo) switchTrip(id);
    navigate(destino);
  }

  async function verEjemplo() {
    setCargandoEjemplo(true);
    try {
      await crearViajeDeEjemplo();
      pushToast("Viaje de ejemplo listo: Costa Brava, con el primer día hecho.", "success");
      navigate("/viaje");
    } finally {
      setCargandoEjemplo(false);
    }
  }

  // Un enlace con ?ejemplo=1 abre directamente el viaje de ejemplo: sirve para enseñar la app.
  const pideEjemplo = params.get("ejemplo") === "1";
  useEffect(() => {
    // La versión de prueba (VITE_DEMO=1) lo carga sola la primera vez que se abre.
    const demo = import.meta.env.VITE_DEMO === "1" && !hayEjemplo && !demoYaCargada();
    if (!pideEjemplo && !demo) return;
    void crearViajeDeEjemplo().then(() => navigate("/viaje", { replace: true }));
  }, [pideEjemplo, hayEjemplo, navigate]);

  function borrar(id: string, nombre: string) {
    if (trips.length === 1) {
      pushToast("Es tu único viaje: crea otro antes de borrarlo.", "info");
      return;
    }
    openModal({
      type: "confirm",
      title: "Borrar viaje",
      message: `Se borrará "${nombre}" con sus paradas, gastos y diario. Esto no se puede deshacer.`,
      confirmLabel: "Borrar",
      onConfirm: () => {
        deleteTrip(id);
        pushToast(`Viaje "${nombre}" borrado.`, "success");
      },
    });
  }

  // Las cuatro formas de empezar un viaje, en tarjetas con su explicación:
  // como botones sueltos en la cabecera no se entendía qué hacía cada uno.
  const accesos = [
    { etiqueta: "Crear con IA", frase: "Dime un destino y te monto la ruta", icono: Wand2, alPulsar: () => navigate("/crear") },
    { etiqueta: "Explorar rutas", frase: `${TODAS_LAS_RUTAS.length} rutas ya montadas`, icono: Compass, alPulsar: () => navigate("/explorar") },
    { etiqueta: "Viaje vacío", frase: "Empieza de cero, a tu manera", icono: Plus, alPulsar: () => setCreando(true) },
    { etiqueta: "Importar", frase: "Un viaje que te han pasado", icono: Download, alPulsar: () => navigate("/importar") },
  ];

  return (
    <div className="h-full overflow-y-auto bg-(--color-bg) pb-12">
      <header className="cabecera-marca safe-x relative overflow-hidden rounded-b-[28px] bg-(--color-brand) pb-6 pt-[calc(env(safe-area-inset-top)+14px)] text-white lg:pb-14">
        {/* Dos círculos de luz que se mueven despacio: dan vida a la cabecera sin distraer. */}
        <span className="luz-cabecera luz-1" aria-hidden="true" />
        <span className="luz-cabecera luz-2" aria-hidden="true" />

        <div className="relative flex items-center justify-between gap-4">
          <Logo />
          <EnlacesEscritorio />
          <span className="text-sm text-white/75 lg:hidden">{trips.length === 1 ? "1 viaje" : `${trips.length} viajes`}</span>
        </div>

        <h1 className="aparece-arriba relative mt-5 text-[1.75rem] font-extrabold leading-tight lg:mt-12 lg:text-5xl lg:tracking-tight">¿A dónde vamos ahora?</h1>
        <p className="aparece-arriba relative mt-1 text-sm text-white/80 lg:mt-3 lg:text-xl" style={{ animationDelay: "60ms" }}>
          Tus viajes, rutas e ideas, todo en un sitio.
        </p>

        {/* El buscador con el borde amarillo grueso: es lo que más se ve
            de la portada y lo que más se usa. */}
        <button
          onClick={() => navigate("/crear")}
          className="aparece-arriba levanta relative mt-4 flex w-full items-center gap-3 rounded-2xl border-[3px] border-(--color-accent) bg-white px-4 py-3.5 text-left text-[#1a1a1a] shadow-lg lg:mt-8 lg:px-6 lg:py-5"
          style={{ animationDelay: "120ms" }}
        >
          <Search size={20} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">¿A dónde quieres ir?</span>
            <span className="block truncate text-xs text-[#595959]">Dime un destino y te monto la ruta día a día</span>
          </span>
          <Wand2 size={18} className="shrink-0 text-(--color-navigation) lg:hidden" aria-hidden="true" />
          {/* En el ordenador, el botón de buscar al final de la caja, como en una web de reservas. */}
          <span className="boton-brillo hidden shrink-0 items-center gap-2 rounded-lg bg-(--color-navigation) px-6 py-3 text-base font-bold text-white lg:flex">
            <Wand2 size={18} aria-hidden="true" /> Crear ruta
          </span>
        </button>

      </header>

      <div className="safe-x cascada lg:pt-4">
        {!hayEjemplo && (
          <button
            onClick={() => void verEjemplo()}
            disabled={cargandoEjemplo}
            className="tarjeta-elevable mt-5 flex w-full items-center gap-3 rounded-2xl border-2 border-dashed p-4 text-left"
            style={{ borderColor: "color-mix(in srgb, var(--color-navigation) 45%, transparent)", background: "color-mix(in srgb, var(--color-navigation) 6%, var(--color-surface))" }}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-(--color-accent) text-[#1a1a1a]">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-(--color-text)">{cargandoEjemplo ? "Preparando el viaje…" : "Ver un viaje de ejemplo"}</span>
              <span className="block text-xs text-(--color-text-muted)">Costa Brava en 4 días, con gastos, diario, reservas y el primer día hecho.</span>
            </span>
          </button>
        )}

        {creando && (
          <div className="mt-5">
            <NuevoViaje onCerrar={() => setCreando(false)} />
          </div>
        )}

        <Seccion titulo="Empieza un viaje">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
            {accesos.map((a) => (
              <button
                key={a.etiqueta}
                onClick={a.alPulsar}
                className="levanta flex flex-col items-start gap-2 rounded-(--radius-card) border bg-(--color-surface) p-3 text-left shadow-(--shadow-card) lg:flex-row lg:items-center lg:gap-3 lg:p-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--color-brand-soft) text-(--color-link) lg:h-12 lg:w-12">
                  <a.icono size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold leading-tight text-(--color-text)">{a.etiqueta}</span>
                  <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-(--color-text-muted)">{a.frase}</span>
                </span>
              </button>
            ))}
          </div>
        </Seccion>

        {/* El que está en marcha, grande y con atajos: es el que se abre el
            95% de las veces que se entra aquí. */}
        {activo && (
          <Seccion titulo="Continúa tu viaje">
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4">
            <SwipeToDelete deleteLabel={`Borrar el viaje ${activo.name}`} onDelete={() => borrar(activo.id, activo.name)} radio="rounded-(--radius-card)">
              <TarjetaViaje viaje={activo} alAbrir={() => abrir(activo.id, activo.isActive)} alto="h-52 lg:h-72" />
            </SwipeToDelete>
            <div className="mt-3 grid grid-cols-4 gap-2 lg:mt-0 lg:grid-cols-2">
              {[
                { etiqueta: "Mapa", icono: MapIcon, destino: "/mapa" },
                { etiqueta: "Días", icono: Route, destino: "/itinerario" },
                { etiqueta: "Hoteles", icono: BedDouble, destino: "/mas/dormir" },
                { etiqueta: "Gastos", icono: Wallet, destino: "/gastos" },
              ].map((a) => (
                <button
                  key={a.destino}
                  onClick={() => abrir(activo.id, activo.isActive, a.destino)}
                  className="tarjeta-elevable flex flex-col items-center justify-center gap-1 rounded-2xl border bg-(--color-surface) py-2.5 text-xs font-semibold text-(--color-text) shadow-(--shadow-card) lg:gap-2 lg:text-sm"
                  style={{ borderColor: "var(--color-border)" }}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-(--color-brand-soft) lg:h-11 lg:w-11">
                    <a.icono size={20} className="text-(--color-link)" aria-hidden="true" />
                  </span>
                  {a.etiqueta}
                </button>
              ))}
            </div>
            </div>
          </Seccion>
        )}

        {proximos.length > 0 && (
          <Seccion titulo="Próximos viajes">
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {proximos.map((t) => (
                <li key={t.id}>
                  {/* Se borra deslizando, igual que los gastos. */}
                  <SwipeToDelete deleteLabel={`Borrar el viaje ${t.name}`} onDelete={() => borrar(t.id, t.name)} radio="rounded-(--radius-card)">
                    <TarjetaViaje viaje={t} alAbrir={() => abrir(t.id, t.isActive)} />
                  </SwipeToDelete>
                </li>
              ))}
            </ul>
          </Seccion>
        )}

        {/* Las rutas por tipo de viaje: tres tarjetas que llevan a Explorar ya filtrado. */}
        <Seccion titulo="Explora por tipo de viaje" accion={{ etiqueta: "Ver temas", alPulsar: () => navigate("/explorar") }}>
          <div className="grid grid-cols-3 gap-2.5 lg:gap-4">
            {TIPOS_DE_VIAJE.map((t) => (
              <TarjetaCategoria key={t.id} categoria={t} cuenta={contarTipo(TODAS_LAS_RUTAS, t.id)} activa={false} grande alPulsar={() => navigate(`/explorar?tipo=${t.id}`)} />
            ))}
          </div>
        </Seccion>

        {ideas.length > 0 && (
          <Seccion titulo="Ideas para tu próximo viaje" accion={{ etiqueta: "Ver todas", alPulsar: () => navigate("/explorar") }}>
            <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 lg:mx-0 lg:px-0 lg:py-1">
              {ideas.map((r) => (
                <TarjetaIdea key={r.id} ruta={r} alAbrir={() => navigate(`/explorar?q=${encodeURIComponent(r.name)}`)} />
              ))}
            </div>
          </Seccion>
        )}

        {terminados.length > 0 && (
          <Seccion titulo="Viajes que ya hiciste">
            <PilaDeViajes viajes={terminados} alAbrir={abrir} alBorrar={borrar} />
          </Seccion>
        )}
      </div>
    </div>
  );
}
