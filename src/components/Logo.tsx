import { Plane } from "lucide-react";

/**
 * La marca de la app: el avión en su cuadro y el nombre.
 *
 * Propia a propósito: la app se parece a las de reservas en cómo se ordena,
 * no en la marca. El cuadro lleva el ámbar de acento en una esquina para que
 * se reconozca también en pequeño.
 */
export function Logo({ compacto = false }: { compacto?: boolean }) {
  return (
    <span className="flex items-center gap-2 text-white">
      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-white/15">
        <span className="absolute -right-2 -top-2 h-4 w-4 rotate-45 bg-(--color-accent)" aria-hidden="true" />
        <Plane size={17} className="relative -rotate-12" aria-hidden="true" />
      </span>
      {!compacto && <span className="text-xl font-extrabold tracking-tight">Easy Travel</span>}
    </span>
  );
}
