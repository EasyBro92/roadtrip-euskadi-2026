import { Check } from "lucide-react";
import clsx from "clsx";
import type { Categoria } from "./categorias";

/**
 * Una categoría de viaje como tarjeta de color: icono, nombre y cuántas rutas
 * hay. La grande lleva además su frase. Elegida, se marca con un borde ámbar
 * y una marca, y se vuelve a pulsar para quitarla.
 */
export function TarjetaCategoria({
  categoria,
  cuenta,
  activa,
  grande = false,
  alPulsar,
}: {
  categoria: Categoria<string>;
  cuenta: number;
  activa: boolean;
  grande?: boolean;
  alPulsar: () => void;
}) {
  const Icono = categoria.icono;
  return (
    <button
      onClick={alPulsar}
      aria-pressed={activa}
      aria-label={`${categoria.etiqueta}: ${cuenta} rutas`}
      className={clsx(
        "levanta relative flex flex-col overflow-hidden rounded-(--radius-card) text-left text-white shadow-(--shadow-card) transition-[outline-color,transform]",
        grande ? "min-h-24 justify-between p-3 lg:min-h-32 lg:p-4" : "min-h-[5.25rem] items-center justify-center gap-1.5 p-2 text-center lg:min-h-24",
        activa ? "outline-[3px] outline-offset-2 outline-(--color-accent)" : "outline-0 outline-transparent",
      )}
      style={{ background: categoria.fondo, outlineStyle: "solid" }}
    >
      {/* El icono grande y difuminado al fondo, como marca de agua. */}
      <Icono size={grande ? 76 : 56} strokeWidth={1.2} className="pointer-events-none absolute -bottom-3 -right-3 text-white/15" aria-hidden="true" />
      {activa && (
        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-(--color-accent) text-[#1a1a1a]">
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
      <span className={clsx("relative flex items-center justify-center rounded-lg bg-white/20", grande ? "h-9 w-9 lg:h-11 lg:w-11" : "h-8 w-8")}>
        <Icono size={grande ? 20 : 17} aria-hidden="true" />
      </span>
      <span className="relative w-full min-w-0">
        <span className={clsx("block truncate font-extrabold leading-tight", grande ? "text-sm lg:text-lg" : "text-[0.75rem] tracking-tight lg:text-sm")}>{categoria.etiqueta}</span>
        {grande && <span className="hidden truncate text-xs text-white/85 sm:block lg:text-sm">{categoria.frase}</span>}
        <span className="block text-xs text-white/80">{cuenta} rutas</span>
      </span>
    </button>
  );
}
