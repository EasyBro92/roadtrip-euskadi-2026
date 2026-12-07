import { ChevronDown, ChevronLeft, House, LayoutDashboard } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { Logo } from "../../components/Logo";
import { useT } from "../../hooks/useT";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";
import { ITEMS } from "./BottomNav";
import { EnlacesEscritorio } from "./EnlacesEscritorio";
import { indicePestana } from "./direccion";

/**
 * La barra azul de arriba en todas las pantallas de un viaje.
 *
 * En el móvil: volver al inicio a la izquierda, el nombre del viaje (que
 * abre el cambio rápido de viaje) en el centro y el resumen a la derecha.
 *
 * En el ordenador hace además de menú, como la cabecera de una web de
 * reservas: la marca y los accesos de la app en la primera fila, y debajo
 * las cinco pestañas del viaje como píldoras. La barra de abajo del móvil
 * desaparece: con ratón se busca arriba, no abajo.
 */
export function BarraViaje() {
  const navigate = useNavigate();
  const nombre = useTripStore((s) => s.trip.name);
  const openModal = useUIStore((s) => s.openModal);

  return (
    <header className="barra-viaje safe-top relative z-[700] shrink-0 bg-(--color-brand) text-white">
      {/* Móvil */}
      <div className="safe-x flex h-13 items-center gap-1 lg:hidden" style={{ "--safe-x-min": "0.5rem" } as React.CSSProperties}>
        <button
          onClick={() => navigate("/viajes")}
          aria-label="Volver al inicio"
          className="flex h-10 shrink-0 items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-semibold active:bg-white/15"
        >
          <ChevronLeft size={20} aria-hidden="true" />
          <House size={18} aria-hidden="true" />
          <span className="ml-1">Inicio</span>
        </button>

        <button
          onClick={() => openModal({ type: "trip-switcher" })}
          aria-label={`Viaje: ${nombre}. Cambiar de viaje`}
          className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-2 active:bg-white/15"
        >
          <span className="truncate text-base font-bold">{nombre}</span>
          <ChevronDown size={16} className="shrink-0 opacity-80" aria-hidden="true" />
        </button>

        <button onClick={() => navigate("/viaje")} aria-label="Resumen del viaje" className="flex h-10 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/15">
          <LayoutDashboard size={19} aria-hidden="true" />
        </button>
      </div>

      {/* Ordenador */}
      <div className="safe-x hidden lg:block">
        <div className="flex h-16 items-center gap-4">
          <Link to="/viajes" aria-label="Easy Travel: ir al inicio" className="shrink-0 rounded-lg">
            <Logo />
          </Link>
          <span className="h-6 w-px bg-white/25" aria-hidden="true" />
          <button
            onClick={() => openModal({ type: "trip-switcher" })}
            aria-label={`Viaje: ${nombre}. Cambiar de viaje`}
            className="flex min-w-0 max-w-[420px] items-center gap-1.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/12"
          >
            <span className="truncate text-base font-bold">{nombre}</span>
            <ChevronDown size={16} className="shrink-0 opacity-80" aria-hidden="true" />
          </button>
          <div className="flex-1" />
          <EnlacesEscritorio />
          <button
            onClick={() => navigate("/viaje")}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/40 px-3 text-sm font-semibold transition-colors hover:bg-white/12"
          >
            <LayoutDashboard size={16} aria-hidden="true" /> Resumen
          </button>
        </div>
        <PestanasEscritorio />
      </div>
    </header>
  );
}

/**
 * Las cinco pestañas del viaje en la cabecera del ordenador, con un marco que
 * se desliza de una a otra al cambiar: así se ve de dónde vienes y a dónde vas.
 */
function PestanasEscritorio() {
  const { t } = useT();
  const { pathname } = useLocation();
  const activa = indicePestana(pathname);
  const fila = useRef<HTMLDivElement>(null);
  const [marco, setMarco] = useState<{ x: number; ancho: number } | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const nodo = fila.current?.querySelectorAll<HTMLElement>("[data-pestana]")[activa];
      setMarco(nodo ? { x: nodo.offsetLeft, ancho: nodo.offsetWidth } : null);
    };
    medir();
    // La fuente llega un instante después y cambia el ancho de las etiquetas.
    void document.fonts?.ready.then(medir);
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [activa]);

  return (
    <div ref={fila} className="relative -ml-1 flex gap-1 pb-3">
      <span
        aria-hidden="true"
        className="indicador-pestana pointer-events-none absolute left-0 top-0 h-10 rounded-full border border-white bg-white/12"
        style={{ width: marco?.ancho ?? 0, transform: `translateX(${marco?.x ?? 0}px)`, opacity: marco ? 1 : 0 }}
      />
      {ITEMS.map(({ to, label, icon: Icon }, i) => (
        <NavLink
          key={to}
          to={to}
          data-pestana
          state={{ tabDesde: activa }}
          className={clsx(
            "relative flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
            i === activa ? "text-white" : "text-white/85 hover:bg-white/10 hover:text-white",
          )}
        >
          <Icon size={17} aria-hidden="true" className={i === activa ? "icono-salta" : undefined} key={i === activa ? "activa" : "inactiva"} />
          {t(label)}
        </NavLink>
      ))}
    </div>
  );
}
