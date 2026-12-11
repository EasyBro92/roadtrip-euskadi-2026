import { ArrowLeft, CalendarDays, Check, ChevronRight, Compass, Loader2, MapPin, Minus, Pencil, Plus, Users, Wand2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import { Logo } from "../components/Logo";
import { ubicar } from "../services/generator/ItineraryGeneratorService";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { daysBetween, shiftISODate, toISODate } from "../utils/dates";

/** Lo más largo que se deja crear. La propuesta automática llega a 14. */
const MAX_DIAS = 60;
const MAX_DIAS_PROPUESTA = 14;

const CAMPO = "w-full bg-transparent text-base font-semibold text-[#1a1a1a] placeholder:font-normal placeholder:text-[#6b6b6b] focus:outline-none";
const ETIQUETA = "block text-[11px] font-medium text-[#595959]";

function Fila({ icono: Icono, children }: { icono: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-white px-4 py-3">
      <Icono size={20} className="shrink-0 text-[#1a1a1a]" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Contador({ valor, min, max, alCambiar, etiqueta }: { valor: number; min: number; max: number; alCambiar: (n: number) => void; etiqueta: string }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => alCambiar(Math.max(min, valor - 1))}
        disabled={valor <= min}
        aria-label={`${etiqueta}: uno menos`}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c4c4c4] text-(--color-link) disabled:opacity-35"
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <span className="w-8 text-center text-lg font-bold text-[#1a1a1a]" aria-live="polite">
        {valor}
      </span>
      <button
        type="button"
        onClick={() => alCambiar(Math.min(max, valor + 1))}
        disabled={valor >= max}
        aria-label={`${etiqueta}: uno más`}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c4c4c4] text-(--color-link) disabled:opacity-35"
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Una de las formas de montar el viaje: tarjeta grande con icono, título y qué pasa al pulsarla. */
function Forma({
  icono: Icono,
  titulo,
  frase,
  etiqueta,
  destacada = false,
  alPulsar,
}: {
  icono: LucideIcon;
  titulo: string;
  frase: string;
  etiqueta?: string;
  destacada?: boolean;
  alPulsar: () => void;
}) {
  return (
    <button
      onClick={alPulsar}
      className={`levanta relative flex w-full items-center gap-3.5 rounded-(--radius-card) border-2 bg-(--color-surface) p-4 text-left shadow-(--shadow-card) lg:flex-col lg:items-start lg:p-5 ${
        destacada ? "border-(--color-navigation)" : ""
      }`}
      style={destacada ? { background: "color-mix(in srgb, var(--color-navigation) 7%, var(--color-surface))" } : { borderColor: "var(--color-border)" }}
    >
      {etiqueta && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-(--color-accent) px-2.5 py-0.5 text-[11px] font-bold text-[#1a1a1a] lg:left-5 lg:right-auto">{etiqueta}</span>
      )}
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${destacada ? "bg-(--color-navigation) text-white" : "bg-(--color-brand-soft) text-(--color-link)"}`}
      >
        <Icono size={22} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold leading-tight text-(--color-text)">{titulo}</span>
        <span className="mt-0.5 block text-sm leading-snug text-(--color-text-muted)">{frase}</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-(--color-text-muted) lg:hidden" aria-hidden="true" />
    </button>
  );
}

/**
 * Empezar un viaje, como en cualquier app de viajes: primero a dónde, cuándo
 * y cuántos; luego cómo montarlo.
 *
 * Antes "Viaje vacío" pedía sólo un nombre y unos días, sin destino. El viaje
 * nacía sin saber dónde era, y todo lo que venía después lo notaba: "Añadir
 * hotel" buscaba en "Escapada a Santander", el vuelo iba a ninguna parte y el
 * itinerario salía en blanco sin decir qué hacer. Y "Crear con IA" era otra
 * puerta distinta que volvía a preguntar lo mismo.
 *
 * Ahora las dos salen de aquí con los mismos datos: el destino se apunta en
 * cada día, y la propuesta automática ya llega con todo rellenado.
 */
export function NuevoViajePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const createTrip = useTripStore((s) => s.createTrip);
  const pushToast = useUIStore((s) => s.pushToast);

  const hoy = toISODate(new Date());
  const [destino, setDestino] = useState(params.get("destino") ?? "");
  const [ida, setIda] = useState(hoy);
  const [vuelta, setVuelta] = useState(shiftISODate(hoy, 2));
  const [viajeros, setViajeros] = useState(2);
  const [nombre, setNombre] = useState("");
  const [conNombre, setConNombre] = useState(false);
  const [falta, setFalta] = useState(false);
  const campoDestino = useRef<HTMLInputElement>(null);

  // Comprobar el destino mientras se escribe: así se sabe antes de crear si
  // los hoteles y la propuesta van a encontrar algo.
  const [encontrado, setEncontrado] = useState<"buscando" | "si" | "no" | null>(null);
  useEffect(() => {
    const texto = destino.trim();
    if (texto.length < 3) {
      setEncontrado(null);
      return;
    }
    setEncontrado("buscando");
    let vigente = true;
    const espera = window.setTimeout(() => {
      ubicar(texto)
        .then((c) => vigente && setEncontrado(c ? "si" : "no"))
        .catch(() => vigente && setEncontrado(null));
    }, 450);
    return () => {
      vigente = false;
      window.clearTimeout(espera);
    };
  }, [destino]);

  const dias = Math.min(MAX_DIAS, Math.max(1, daysBetween(ida, vuelta) + 1));
  const noches = dias - 1;

  function cambiarIda(fecha: string) {
    if (!fecha) return;
    // Mover la ida mueve la vuelta con ella: se conserva la duración, que es
    // lo que casi siempre ya se tiene decidido.
    setIda(fecha);
    setVuelta(shiftISODate(fecha, dias - 1));
  }

  function cambiarVuelta(fecha: string) {
    if (!fecha) return;
    setVuelta(daysBetween(ida, fecha) < 0 ? ida : fecha);
  }

  function hayDestino(): boolean {
    if (destino.trim().length >= 2) return true;
    setFalta(true);
    campoDestino.current?.focus();
    pushToast("Escribe a dónde vas.", "error");
    return false;
  }

  function proponer() {
    if (!hayDestino()) return;
    const q = new URLSearchParams({
      destino: destino.trim(),
      salida: ida,
      dias: String(Math.min(dias, MAX_DIAS_PROPUESTA)),
      viajeros: String(viajeros),
      auto: "1",
    });
    if (nombre.trim()) q.set("nombre", nombre.trim());
    navigate(`/crear?${q.toString()}`);
  }

  function montarloYo() {
    if (!hayDestino()) return;
    const titulo = nombre.trim() || destino.trim();
    createTrip({ name: titulo, startDate: ida, dayCount: dias, destino: destino.trim(), viajeros });
    pushToast(`Viaje "${titulo}" creado.`, "success");
    navigate("/viaje");
  }

  return (
    <div className="h-dvh overflow-y-auto bg-(--color-bg) pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <header className="cabecera-marca safe-x relative overflow-hidden rounded-b-[28px] bg-(--color-brand) pb-6 pt-[calc(env(safe-area-inset-top)+10px)] text-white lg:pb-10">
        <span className="luz-cabecera luz-1" aria-hidden="true" />
        <span className="luz-cabecera luz-2" aria-hidden="true" />

        <div className="relative flex items-center gap-2">
          <button
            onClick={() => navigate("/viajes")}
            aria-label="Volver al inicio"
            className="-ml-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 lg:hidden"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <span className="text-sm font-semibold text-white/85 lg:hidden">Nuevo viaje</span>
          <Link to="/viajes" aria-label="Easy Travel: ir al inicio" className="hidden lg:block">
            <Logo />
          </Link>
          <div className="flex-1" />
          <EnlacesEscritorio />
        </div>

        <h1 className="aparece-arriba relative mt-4 text-[1.75rem] font-extrabold leading-tight lg:mt-10 lg:text-4xl lg:tracking-tight">Planea tu viaje</h1>
        <p className="aparece-arriba relative mt-1 text-sm text-white/80 lg:text-lg" style={{ animationDelay: "60ms" }}>
          A dónde, cuándo y con quién. Lo demás, paso a paso.
        </p>

        <div
          className="aparece-arriba relative mt-4 flex flex-col gap-[3px] overflow-hidden rounded-2xl border-[3px] border-(--color-accent) bg-(--color-accent) shadow-lg lg:grid lg:grid-cols-[1.4fr_1fr_1fr_auto]"
          style={{ animationDelay: "120ms", colorScheme: "light" }}
        >
          <Fila icono={MapPin}>
            <label className={ETIQUETA}>
              Destino
              <input
                ref={campoDestino}
                value={destino}
                onChange={(e) => {
                  setDestino(e.target.value);
                  setFalta(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && proponer()}
                placeholder="Ciudad, región o país"
                enterKeyHint="go"
                autoFocus={!destino}
                aria-invalid={falta}
                className={CAMPO}
              />
            </label>
          </Fila>
          <div className="grid grid-cols-2 gap-[3px] lg:contents">
            <Fila icono={CalendarDays}>
              <label className={ETIQUETA}>
                Ida
                <input type="date" value={ida} onChange={(e) => cambiarIda(e.target.value)} className={`${CAMPO} text-[15px]`} />
              </label>
            </Fila>
            <Fila icono={CalendarDays}>
              <label className={ETIQUETA}>
                Vuelta
                <input type="date" value={vuelta} min={ida} onChange={(e) => cambiarVuelta(e.target.value)} className={`${CAMPO} text-[15px]`} />
              </label>
            </Fila>
          </div>
          <div className="flex items-center justify-between gap-3 bg-white px-4 py-2.5">
            <span className="flex items-center gap-3 text-[#1a1a1a]">
              <Users size={20} aria-hidden="true" />
              <span className="text-[11px] font-medium text-[#595959] lg:hidden">Viajeros</span>
            </span>
            <Contador valor={viajeros} min={1} max={12} alCambiar={setViajeros} etiqueta="Viajeros" />
          </div>
        </div>

        <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/90">
          <span className="font-semibold">
            {dias} {dias === 1 ? "día" : "días"}
            {noches > 0 && ` · ${noches} ${noches === 1 ? "noche" : "noches"}`} · {viajeros} {viajeros === 1 ? "viajero" : "viajeros"}
          </span>
          {encontrado === "buscando" && (
            <span className="flex items-center gap-1 text-white/75">
              <Loader2 size={13} className="animate-spin" aria-hidden="true" /> Buscando {destino.trim()}…
            </span>
          )}
          {encontrado === "si" && (
            <span className="flex items-center gap-1 text-white/90">
              <Check size={14} aria-hidden="true" /> {destino.trim()} está en el mapa
            </span>
          )}
          {encontrado === "no" && <span className="text-white/80">No encuentro "{destino.trim()}" en el mapa: prueba con el nombre de la ciudad.</span>}
        </div>
      </header>

      <div className="safe-x">
        {conNombre ? (
          <label className="mt-5 block text-xs font-medium text-(--color-text-muted)">
            Nombre del viaje
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder={destino.trim() || "Ruta por la Costa Brava"}
              autoFocus
              className="mt-1 w-full rounded-(--radius-control) border bg-(--color-surface) px-3 py-2.5 text-sm text-(--color-text)"
              style={{ borderColor: "var(--color-border)" }}
            />
          </label>
        ) : (
          <button onClick={() => setConNombre(true)} className="control-en-linea mt-4 flex items-center gap-1.5 text-sm font-semibold text-(--color-link)">
            <Pencil size={14} aria-hidden="true" /> Ponerle otro nombre al viaje
          </button>
        )}

        <h2 className="mt-6 text-lg font-extrabold tracking-tight text-(--color-text) lg:text-2xl">¿Cómo lo quieres montar?</h2>
        <p className="mt-0.5 text-sm text-(--color-text-muted)">Después podrás cambiarlo todo: añadir sitios, hoteles, vuelos y gastos.</p>

        <div className="cascada mt-4 grid gap-3 lg:grid-cols-3 lg:gap-4">
          <Forma
            icono={Wand2}
            titulo="Propónme un plan"
            frase={
              dias > MAX_DIAS_PROPUESTA
                ? `Te propongo sitios para los primeros ${MAX_DIAS_PROPUESTA} días; el resto lo añades tú.`
                : "Te reparto los sitios que más merecen la pena en cada día. Tú lo retocas."
            }
            etiqueta="Lo más rápido"
            destacada
            alPulsar={proponer}
          />
          <Forma icono={Pencil} titulo="Lo monto yo" frase="Con los días ya creados. Tú añades los sitios, el hotel y lo que quieras." alPulsar={montarloYo} />
          <Forma
            icono={Compass}
            titulo="Ver rutas ya hechas"
            frase="Rutas del catálogo para copiar tal cual y adaptarlas."
            alPulsar={() => navigate(destino.trim() ? `/explorar?q=${encodeURIComponent(destino.trim())}` : "/explorar")}
          />
        </div>
      </div>
    </div>
  );
}
