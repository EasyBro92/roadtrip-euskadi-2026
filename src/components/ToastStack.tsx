import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useUIStore } from "../stores/useUIStore";

const ICONS = { info: Info, success: CheckCircle2, error: AlertCircle };
const TONE_CLASSES = {
  info: "bg-(--color-surface) text-(--color-text)",
  success: "bg-(--color-progress) text-white",
  error: "bg-(--color-cancelled) text-white",
};

/** Toasts accesibles (sección 14): auto-dismiss, `role="status"` para lectores de pantalla. */
export function ToastStack() {
  const toasts = useUIStore((s) => s.toasts);
  const dismissToast = useUIStore((s) => s.dismissToast);

  useEffect(() => {
    // Con botón dura más: hay que tener tiempo de leerlo y de pulsarlo.
    const timers = toasts.map((toast) => setTimeout(() => dismissToast(toast.id), toast.accion ? 6000 : 4000));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dismissToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3.75rem)] z-[1200] flex flex-col items-center gap-2 px-4 lg:top-[calc(env(safe-area-inset-top)+8.5rem)] lg:items-end lg:px-8">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.tone];
        return (
          <div
            key={toast.id}
            role="status"
            className={`aviso-entra pointer-events-auto flex max-w-sm items-center gap-2 rounded-(--radius-control) px-4 py-2.5 text-sm font-medium shadow-(--shadow-card) ${TONE_CLASSES[toast.tone]}`}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{toast.message}</span>
            {toast.accion && (
              <button
                onClick={() => {
                  toast.accion!.alPulsar();
                  dismissToast(toast.id);
                }}
                className="control-en-linea -my-1 ml-2 shrink-0 rounded-full px-2 py-1 text-sm font-bold uppercase tracking-wide underline-offset-2 hover:underline"
              >
                {toast.accion.etiqueta}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
