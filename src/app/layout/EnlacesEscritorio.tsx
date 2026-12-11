import { Compass, Download, Luggage, Plus } from "lucide-react";
import { NavLink } from "react-router-dom";
import clsx from "clsx";

const ENLACES = [
  { to: "/viajes", etiqueta: "Mis viajes", icono: Luggage },
  { to: "/explorar", etiqueta: "Explorar", icono: Compass },
  // Una sola puerta para empezar: desde ahí se elige si con propuesta o a mano.
  { to: "/nuevo", etiqueta: "Nuevo viaje", icono: Plus },
  { to: "/importar", etiqueta: "Importar", icono: Download },
];

/**
 * Los accesos de la app en la barra azul, solo en el ordenador.
 *
 * En el móvil están en la portada como botones; en una pantalla ancha sobra
 * sitio arriba a la derecha, que es donde se buscan en cualquier web.
 */
export function EnlacesEscritorio({ sinCrear = false }: { sinCrear?: boolean }) {
  return (
    <nav aria-label="Secciones de la app" className="hidden items-center gap-1 lg:flex">
      {ENLACES.filter((e) => !(sinCrear && e.to === "/nuevo")).map(({ to, etiqueta, icono: Icono }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            clsx(
              "flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-white transition-colors hover:bg-white/12",
              isActive && "bg-white/15",
            )
          }
        >
          <Icono size={16} aria-hidden="true" />
          {etiqueta}
        </NavLink>
      ))}
    </nav>
  );
}
