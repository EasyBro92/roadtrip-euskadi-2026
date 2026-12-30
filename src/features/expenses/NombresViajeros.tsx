import { Check, Users } from "lucide-react";
import { useState } from "react";
import { useTripStore } from "../../stores/useTripStore";
import { useUIStore } from "../../stores/useUIStore";

const SIN_NOMBRE = /^Viajero \d+$/;

/**
 * "¿Cómo os llamáis?", la primera vez que se abren los gastos.
 *
 * El viaje se crea sabiendo cuántos sois, no cómo os llamáis, y las cuentas
 * salían como "Viajero 3 debe a Viajero 1". Cambiarlo estaba escondido en
 * Configuración. Aquí se pide justo donde hace falta, y desaparece en cuanto
 * todos tienen nombre.
 */
export function NombresViajeros() {
  const travelers = useTripStore((s) => s.trip.travelers);
  const setTripMeta = useTripStore((s) => s.setTripMeta);
  const pushToast = useUIStore((s) => s.pushToast);
  const pendientes = travelers.length > 1 && travelers.some((t) => SIN_NOMBRE.test(t.name));
  const [nombres, setNombres] = useState<Record<string, string>>({});

  if (!pendientes) return null;

  function guardar() {
    setTripMeta({
      travelers: travelers.map((t) => ({ ...t, name: nombres[t.id]?.trim() || t.name })),
    });
    pushToast("Nombres guardados.", "success");
  }

  return (
    <section className="aparece-arriba mb-4 rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: "#f08a24" }}>
          <Users size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-extrabold leading-tight text-(--color-text)">¿Cómo os llamáis?</p>
          <p className="text-xs text-(--color-text-muted)">Para que las cuentas digan quién debe a quién.</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {travelers.map((t) => (
          <label key={t.id} className="flex items-center gap-2 rounded-(--radius-control) border bg-(--color-bg) px-3 py-2" style={{ borderColor: "var(--color-border)" }}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden="true" />
            <span className="sr-only">Nombre de {t.name}</span>
            <input
              value={nombres[t.id] ?? (SIN_NOMBRE.test(t.name) ? "" : t.name)}
              onChange={(e) => setNombres((n) => ({ ...n, [t.id]: e.target.value }))}
              placeholder={t.name}
              className="min-w-0 flex-1 bg-transparent text-sm text-(--color-text) focus:outline-none"
            />
          </label>
        ))}
      </div>
      <button
        onClick={guardar}
        disabled={!Object.values(nombres).some((n) => n.trim())}
        className="mt-3 flex items-center gap-1.5 rounded-full bg-(--color-navigation) px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        <Check size={15} aria-hidden="true" /> Guardar nombres
      </button>
    </section>
  );
}
