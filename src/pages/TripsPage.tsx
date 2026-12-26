import { Logo } from "../components/Logo";
import { TarjetaCategoria } from "../features/explore/TarjetaCategoria";
import { TIPOS_DE_VIAJE, contarTipo } from "../features/explore/categorias";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import { ArrowRight, BedDouble, Compass, Sparkles, Download, Map as MapIcon, Plus, Route, Search, Wallet, Wand2 } from "lucide-react";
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

  const [buscado, setBuscado] = useState("");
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
    { etiqueta: "Nuevo viaje", frase: "Destino y fechas, y te ayudo a montarlo", icono: Plus, alPulsar: () => navigate("/nuevo") },
    { etiqueta: "Propónme un plan", frase: "Te reparto los sitios de cada día", icono: Wand2, alPulsar: () => navigate("/crear") },
    { etiqueta: "Explorar rutas", frase: `${TODAS_LAS_RUTAS.length} rutas ya montadas`, icono: Compass, alPulsar: () => navigate("/explorar") },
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
            de la portada y lo que más se usa. Antes era un botón que parecía
            una caja de texto pero no dejaba escribir; ahora se escribe aquí
            y se sigue con fechas y viajeros ya con el destino puesto. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = buscado.trim();
            navigate(q ? `/nuevo?destino=${encodeURIComponent(q)}` : "/nuevo");
          }}
          className="aparece-arriba levanta relative mt-4 flex w-full items-center gap-3 rounded-2xl border-[3px] border-(--color-accent) bg-white py-2 pl-4 pr-2 text-left text-[#1a1a1a] shadow-lg lg:mt-8 lg:py-3 lg:pl-6 lg:pr-3"
          style={{ animationDelay: "120ms", colorScheme: "light" }}
        >
          <Search size={20} className="shrink-0" aria-hidden="true" />
          <label className="min-w-0 flex-1">
            <span className="sr-only">¿A dónde quieres ir?</span>
            <input
              value={buscado}
              onChange={(e) => setBuscado(e.target.value)}
              placeholder="¿A dónde quieres ir?"
              enterKeyHint="go"
              className="w-full bg-transparent py-1.5 text-base font-semibold placeholder:font-semibold placeholder:text-[#1a1a1a] focus:outline-none focus:placeholder:text-[#8a8a8a] lg:text-lg"
            />
          </label>
          <button
            type="submit"
            className="boton-brillo flex shrink-0 items-center gap-2 rounded-xl bg-(--color-navigation) px-4 py-2.5 text-sm font-bold text-white lg:px-6 lg:py-3 lg:text-base"
          >
            Empezar <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>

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

        {/* Las rutas por tipo de viaje: seis tarjetas que llevan a Explorar ya filtrado. */}
        <Seccion titulo="Explora por tipo de viaje" accion={{ etiqueta: "Ver temas", alPulsar: () => navigate("/explorar") }}>
          <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-6 lg:gap-4">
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
