import { BookOpen, Map, MoreHorizontal, Route, Wallet } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { indicePestana } from "./direccion";
import clsx from "clsx";
import { useT } from "../../hooks/useT";

export const ITEMS = [
  { to: "/mapa", label: "Mapa", icon: Map },
  { to: "/itinerario", label: "Itinerario", icon: Route },
  { to: "/diario", label: "Diario", icon: BookOpen },
  { to: "/gastos", label: "Gastos", icon: Wallet },
  { to: "/mas", label: "Más", icon: MoreHorizontal },
];

/**
 * Barra inferior fija (sección 16). Estilo Material 3 / Google Maps: el
 * destino activo lleva una "píldora" de fondo tras el icono en vez de
 * limitarse a cambiar de color. Objetivo táctil >= 44px, accesible con una mano.
 */
export function BottomNav() {
  const { t } = useT();
  // La pestaña de la que sales viaja con la navegación: así la nueva sabe si entrar por la derecha o por la izquierda.
  const desde = indicePestana(useLocation().pathname);

  return (
    <nav
      aria-label={t("Navegación principal")}
      className="nav-inferior safe-bottom safe-x flex shrink-0 items-stretch justify-around border-t bg-(--color-surface) lg:hidden"
      // La barra ocupa todo el ancho a propósito: solo necesita el recorte
      // real del dispositivo, no el margen de lectura de las páginas.
      style={{ borderColor: "var(--color-border)", "--safe-x-min": "0px" } as React.CSSProperties}
    >
      {ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} state={{ tabDesde: desde }} className="flex flex-1 flex-col items-center justify-center gap-1 py-2">
          {({ isActive }) => (
            <>
              <span
                className="relative flex h-8 w-16 items-center justify-center"
              >
                {/* La píldora de la pestaña elegida crece con un rebote al llegar. */}
                {isActive && <span className="pildora-entra absolute inset-0 rounded-full bg-(--color-navigation)/12" aria-hidden="true" />}
                {/*
                 * El activo va relleno, no sólo más grueso y de otro color.
                 *
                 * A plena luz, con el móvil en el salpicadero, la diferencia
                 * de color entre azul y gris se pierde y el grosor de trazo
                 * no se aprecia. Una silueta maciza frente a un contorno se
                 * distingue igual aunque no se distinga el color.
                 */}
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.2 : 1.9}
                  fill={isActive ? "currentColor" : "none"}
                  fillOpacity={isActive ? 0.18 : undefined}
                  key={isActive ? "activa" : "inactiva"}
                  className={clsx("relative", isActive ? "icono-salta text-(--color-link)" : "text-(--color-text-muted)")}
                  aria-hidden="true"
                />
              </span>
              <span className={clsx("text-xs", isActive ? "font-semibold text-(--color-link)" : "text-(--color-text-muted)")}>{t(label)}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
