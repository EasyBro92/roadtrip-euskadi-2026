import { Logo } from "../components/Logo";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import {
  ArrowLeft,
  Binoculars,
  Bus,
  CalendarDays,
  Car,
  Check,
  CircleDot,
  Clock,
  Coffee,
  Footprints,
  Landmark,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Rocket,
  Route,
  ScrollText,
  Sparkles,
  Trees,
  Umbrella,
  UtensilsCrossed,
  Wallet,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CategoryThumb } from "../components/CategoryThumb";
import { TarjetaReservas } from "../components/TarjetaReservas";
import { etiquetaParada } from "../features/itinerary/etiquetaParada";
import {
  ItineraryGeneratorService,
  type FaseGeneracion,
  type Interes,
  type Ritmo,
  type SugerenciaParada,
  type Transporte,
} from "../services/generator/ItineraryGeneratorService";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { shiftISODate, toISODate } from "../utils/dates";
import { formatDateLong } from "../utils/format";

interface Opcion<T> {
  id: T;
  label: string;
  icono: LucideIcon;
  pista?: string;
}

const INTERESES: Opcion<Interes>[] = [
  { id: "cultura", label: "Museos", icono: Landmark },
  { id: "monumentos", label: "Monumentos", icono: ScrollText },
  { id: "gastronomia", label: "Comer bien", icono: UtensilsCrossed },
  { id: "naturaleza", label: "Naturaleza", icono: Trees },
  { id: "playa", label: "Playa", icono: Umbrella },
  { id: "ocio", label: "Miradores", icono: Binoculars },
];

const RITMOS: Opcion<Ritmo>[] = [
  { id: "tranquilo", label: "Tranquilo", icono: Coffee, pista: "3 sitios al día" },
  { id: "normal", label: "Normal", icono: Footprints, pista: "4 sitios al día" },
  { id: "intenso", label: "Intenso", icono: Rocket, pista: "6 sitios al día" },
];

const TRANSPORTES: Opcion<Transporte>[] = [
  { id: "pie", label: "A pie", icono: Footprints, pista: "Hasta 2 km" },
  { id: "publico", label: "Bus o metro", icono: Bus, pista: "Hasta 6 km" },
  { id: "coche", label: "En coche", icono: Car, pista: "Hasta 20 km" },
];

const MAX_DIAS = 14;

/** Lo que se ve mientras se espera, paso a paso. */
const PASOS: Record<"destino" | "entre", { fase: FaseGeneracion; texto: string }[]> = {
  destino: [
    { fase: "lugar", texto: "Buscando el destino en el mapa" },
    { fase: "sitios", texto: "Reuniendo los sitios que te interesan" },
    { fase: "orden", texto: "Ordenando por lo más conocido" },
  ],
  entre: [
    { fase: "lugar", texto: "Buscando la salida y la llegada" },
    { fase: "ruta", texto: "Trazando la carretera" },
    { fase: "sitios", texto: "Mirando qué hay por el camino" },
    { fase: "orden", texto: "Repartiendo los días" },
  ],
};

/**
 * Tarjetas de opción con icono, para los intereses (varias) y para el ritmo
 * y el transporte (una). Se leen de un vistazo y se pulsan con el pulgar,
 * que con píldoras de texto costaba.
 */
function Opciones<T extends string>({
  titulo,
  opciones,
  elegidas,
  alPulsar,
  multiple = false,
}: {
  titulo: string;
  opciones: Opcion<T>[];
  elegidas: T[];
  alPulsar: (id: T) => void;
  multiple?: boolean;
}) {
  return (
    <section className="mt-6">
      <h2 className="mb-2.5 text-base font-bold text-(--color-text)">{titulo}</h2>
      <div role={multiple ? "group" : "radiogroup"} aria-label={titulo} className={`grid grid-cols-3 gap-2 ${multiple ? "lg:grid-cols-6" : ""}`}>
        {opciones.map((o) => {
          const activa = elegidas.includes(o.id);
          return (
            <button
              key={o.id}
              onClick={() => alPulsar(o.id)}
              role={multiple ? undefined : "radio"}
              aria-pressed={multiple ? activa : undefined}
              aria-checked={multiple ? undefined : activa}
              className={`tarjeta-elevable relative flex flex-col items-center gap-1 rounded-2xl border-2 px-1.5 py-3 text-center ${
                activa ? "border-(--color-navigation)" : "bg-(--color-surface)"
              }`}
              style={
                activa
                  ? { background: "color-mix(in srgb, var(--color-navigation) 9%, var(--color-surface))" }
                  : { borderColor: "var(--color-border)" }
              }
            >
              {activa && (
                <span className="absolute right-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-(--color-navigation) text-white">
                  <Check size={11} strokeWidth={3} aria-hidden="true" />
                </span>
              )}
              <o.icono size={22} className={activa ? "text-(--color-link)" : "text-(--color-text-muted)"} aria-hidden="true" />
              <span className="text-[13px] font-semibold leading-tight text-(--color-text)">{o.label}</span>
              {o.pista && <span className="text-[11px] leading-tight text-(--color-text-muted)">{o.pista}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Una fila del buscador blanco: icono a la izquierda y el campo ocupando el resto. */
function Fila({ icono: Icono, children, className = "" }: { icono: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 bg-white px-4 py-3 ${className}`}>
      <Icono size={20} className="shrink-0 text-[#1a1a1a]" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

const CAMPO = "w-full bg-transparent text-base font-semibold text-[#1a1a1a] placeholder:font-normal placeholder:text-[#6b6b6b] focus:outline-none";
const ETIQUETA = "block text-[11px] font-medium text-[#595959]";

/** La espera, con lo que se está haciendo en cada momento y el hueco de lo que viene. */
function Cargando({ pasos, fase, avance, destino, alCancelar, children }: { pasos: { fase: FaseGeneracion; texto: string }[]; fase: FaseGeneracion; avance: number; destino: string; alCancelar: () => void; children?: React.ReactNode }) {
  const actual = Math.max(0, pasos.findIndex((p) => p.fase === fase));
  // La barra avanza por pasos, y dentro del de "sitios" con lo que diga el servicio.
  const porcentaje = Math.round(((actual + Math.min(1, avance)) / pasos.length) * 100);

  return (
    <div aria-live="polite" className="aparece-arriba mt-6">
      <div className="rounded-(--radius-card) border bg-(--color-surface) p-4 shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-base font-bold text-(--color-text)">Preparando {destino}</p>
          <button onClick={alCancelar} className="control-en-linea shrink-0 text-sm font-semibold text-(--color-link)">
            Cancelar
          </button>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--color-surface-muted)">
          <div className="h-full rounded-full bg-(--color-navigation) transition-[width] duration-500 ease-out" style={{ width: `${Math.max(8, porcentaje)}%` }} />
        </div>
        <ol className="mt-3 flex flex-col gap-2">
          {pasos.map((p, i) => (
            <li key={p.fase} className={`flex items-center gap-2.5 text-sm ${i > actual ? "text-(--color-text-muted)" : "text-(--color-text)"}`}>
              {i < actual ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#008234] text-white">
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                </span>
              ) : i === actual ? (
                <Loader2 size={20} className="animate-spin text-(--color-link)" aria-hidden="true" />
              ) : (
                <span className="h-5 w-5 rounded-full border-2" style={{ borderColor: "var(--color-border)" }} aria-hidden="true" />
              )}
              <span className={i === actual ? "font-semibold" : undefined}>{p.texto}</span>
            </li>
          ))}
        </ol>
      </div>

      {children}

      {/* El hueco de los días que vienen: se ve que algo se está montando. */}
      {[0, 1].map((n) => (
        <div key={n} className="mt-5" aria-hidden="true">
          <div className="esqueleto h-4 w-32 rounded" />
          {[0, 1, 2].map((m) => (
            <div key={m} className="mt-3 flex items-center gap-3">
              <div className="esqueleto h-14 w-14 shrink-0 rounded-xl" />
              <div className="flex-1">
                <div className="esqueleto h-3.5 w-3/4 rounded" />
                <div className="esqueleto mt-2 h-3 w-1/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function duracion(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * Genera un itinerario para cualquier destino a partir de datos abiertos.
 *
 * Con la misma cara que el inicio: cabecera azul y el buscador blanco con
 * borde amarillo, debajo las preferencias en tarjetas y abajo del todo un
 * botón fijo que siempre está a mano.
 *
 * Muestra el resultado antes de crear nada: es una propuesta para retocar, no
 * una guía, y conviene verla antes de que se convierta en un viaje.
 */
export function GeneratePage() {
  const navigate = useNavigate();
  // Desde "Nuevo viaje" se llega con destino, fechas y viajeros ya puestos:
  // no se vuelve a preguntar lo mismo, y la propuesta arranca sola.
  const [params] = useSearchParams();
  const desdeNuevo = params.get("auto") === "1";
  const nombrePedido = params.get("nombre")?.trim() ?? "";
  const viajeros = Math.max(1, Number(params.get("viajeros")) || 1);
  const createTrip = useTripStore((s) => s.createTrip);
  const addStop = useTripStore((s) => s.addStop);
  const pushToast = useUIStore((s) => s.pushToast);

  // "destino": un sitio y alrededores. "entre": de A a B viendo lo del camino.
  const [modo, setModo] = useState<"destino" | "entre">("destino");
  const [origen, setOrigen] = useState("");
  const [km, setKm] = useState<number | null>(null);
  /** De qué día son los datos que lleva la app, si la propuesta salió de ellos. */
  const [datosDel, setDatosDel] = useState<string | null>(null);
  const [destino, setDestino] = useState(params.get("destino") ?? "");
  const [dias, setDias] = useState(() => Math.min(MAX_DIAS, Math.max(1, Number(params.get("dias")) || 3)));
  const [intereses, setIntereses] = useState<Interes[]>(["cultura", "gastronomia"]);
  const [ritmo, setRitmo] = useState<Ritmo>("normal");
  const [fechaInicio, setFechaInicio] = useState(() => {
    const salida = params.get("salida");
    return salida && /^\d{4}-\d{2}-\d{2}$/.test(salida) ? salida : toISODate(new Date());
  });
  const [presupuesto, setPresupuesto] = useState("");
  const [transporte, setTransporte] = useState<Transporte>("pie");

  const [generando, setGenerando] = useState(false);
  const [fase, setFase] = useState<FaseGeneracion>("lugar");
  const [avance, setAvance] = useState(0);
  // El resultado se guarda con la búsqueda que lo produjo. Si luego se
  // cambia el destino o los días deja de enseñarse: creado así, saldrían
  // paradas en días que no existen o en otra ciudad.
  const [resultado, setResultado] = useState<{ clave: string; paradas: SugerenciaParada[] | null; error: string | null } | null>(null);
  const clave = JSON.stringify([modo, origen.trim(), destino.trim(), dias, intereses, ritmo, transporte]);
  const vigenteResultado = resultado?.clave === clave ? resultado : null;
  const propuesta = vigenteResultado?.paradas ?? null;
  const error = vigenteResultado?.error ?? null;

  // Cada búsqueda lleva un número: si se cancela o se lanza otra, lo que
  // llegue de la anterior se tira en vez de pisar lo que se ve.
  const busqueda = useRef(0);
  const resultados = useRef<HTMLDivElement>(null);

  function alternarInteres(id: Interes) {
    setIntereses((previos) => (previos.includes(id) ? previos.filter((i) => i !== id) : [...previos, id]));
  }

  async function generar() {
    if (modo === "entre" && origen.trim().length < 3) {
      pushToast("Escribe desde dónde sales.", "error");
      return;
    }
    if (destino.trim().length < 3) {
      pushToast(modo === "entre" ? "Escribe hasta dónde vas." : "Escribe a dónde quieres ir.", "error");
      return;
    }
    const esta = ++busqueda.current;
    const vigente = () => esta === busqueda.current;
    const alAvanzar = (f: FaseGeneracion, a = 0) => {
      if (!vigente()) return;
      setFase(f);
      setAvance(a);
    };

    setGenerando(true);
    setFase("lugar");
    setAvance(0);
    setResultado(null);
    // Se baja a la zona de resultados para que se vea que algo pasa.
    requestAnimationFrame(() => resultados.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    try {
      let paradas: SugerenciaParada[];
      let distancia: number | null = null;
      let fecha: string | null | undefined;
      if (modo === "entre") {
        const resultado = await ItineraryGeneratorService.generateEntre({ origen, destino, dias, intereses, ritmo }, alAvanzar);
        paradas = resultado.paradas;
        distancia = resultado.km;
        fecha = resultado.datosDel;
      } else {
        ({ paradas, datosDel: fecha } = await ItineraryGeneratorService.generate({ destino, dias, intereses, ritmo, transporte }, alAvanzar));
      }
      if (!vigente()) return;
      setKm(distancia);
      setDatosDel(fecha ?? null);
      if (paradas.length === 0) {
        setResultado({ clave, paradas: null, error: `No he encontrado sitios en "${destino.trim()}" con esos filtros. Prueba con más intereses o en coche.` });
      } else {
        setResultado({ clave, paradas, error: null });
      }
    } catch (e) {
      if (vigente()) setResultado({ clave, paradas: null, error: (e as Error).message });
    } finally {
      if (vigente()) setGenerando(false);
    }
  }

  // Llegando con todo puesto, se busca nada más entrar (una sola vez).
  const arrancada = useRef(false);
  useEffect(() => {
    if (!desdeNuevo || arrancada.current || destino.trim().length < 3) return;
    arrancada.current = true;
    void generar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cancelar() {
    busqueda.current++;
    setGenerando(false);
  }

  function aceptar() {
    if (!propuesta) return;
    // La fecha importa de verdad: con ella el itinerario ya sabe avisar de
    // lo que estará cerrado y de qué tiempo hará cada día.
    const importe = Number(presupuesto.replace(",", "."));
    const nombre = nombrePedido || (modo === "entre" ? `${origen.trim()} → ${destino.trim()}` : destino.trim());
    createTrip({
      name: nombre,
      startDate: fechaInicio || toISODate(new Date()),
      dayCount: dias,
      budgetEUR: Number.isFinite(importe) && importe > 0 ? importe : 0,
      // Un destino es la ciudad de todos los días: así hotel y vuelo buscan
      // ahí, y no en el primer museo de la lista.
      destino: modo === "destino" ? destino.trim() : undefined,
      viajeros,
    });

    const diasDelViaje = useTripStore.getState().trip.days;
    for (const sugerencia of propuesta) {
      const dia = diasDelViaje[sugerencia.dayIndex - 1];
      if (!dia) continue;
      addStop(dia.id, {
        name: sugerencia.name,
        category: sugerencia.category,
        coordinates: sugerencia.coordinates,
        recommendedDurationMinutes: sugerencia.recommendedDurationMinutes,
        heroImage: sugerencia.foto,
      });
    }

    pushToast(`Viaje "${nombre}" creado. Ahora, el hotel y lo demás.`, "success");
    // A la portada del viaje, que enseña qué falta (hotel, vuelo, gastos) en
    // orden. Antes saltaba encima la ventana de hoteles sin haber visto aún
    // el viaje, y con la ciudad mal puesta.
    navigate("/viaje");
  }

  const porDia = new Map<number, SugerenciaParada[]>();
  for (const p of propuesta ?? []) porDia.set(p.dayIndex, [...(porDia.get(p.dayIndex) ?? []), p]);
  // Vuelo y hotel del viaje: se ofrecen mientras se prepara la ruta, que es
  // justo cuando uno se pregunta cómo llegar y dónde dormir.
  const ultimoDia = shiftISODate(fechaInicio, Math.max(0, dias - 1));
  const reservas = (
    <TarjetaReservas
      className="aparece-arriba mt-4"
      titulo={generando ? "Mientras tanto: vuelo y hotel" : "Vuelo y hotel"}
      destino={modo === "entre" ? origen : destino}
      destinoHotel={destino}
      ida={fechaInicio}
      vuelta={modo === "entre" || dias <= 1 ? undefined : ultimoDia}
      salidaHotel={dias <= 1 ? shiftISODate(fechaInicio, 1) : ultimoDia}
      adultos={viajeros > 1 ? viajeros : 2}
    />
  );
  const nombreDestino = modo === "entre" && origen.trim() ? `${origen.trim()} → ${destino.trim()}` : destino.trim();

  return (
    <div className="h-dvh overflow-y-auto bg-(--color-bg) pb-[calc(env(safe-area-inset-bottom)+104px)]">
      <header className="cabecera-marca safe-x relative overflow-hidden rounded-b-[28px] bg-(--color-brand) pb-6 pt-[calc(env(safe-area-inset-top)+10px)] text-white">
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
          <span className="flex items-center gap-1.5 text-sm font-semibold text-white/85 lg:hidden">
            <Wand2 size={15} aria-hidden="true" /> Crear con IA
          </span>
          <Link to="/viajes" aria-label="Easy Travel: ir al inicio" className="hidden lg:block">
            <Logo />
          </Link>
          <div className="flex-1" />
          <EnlacesEscritorio />
        </div>

        <h1 className="aparece-arriba relative mt-4 text-[1.75rem] font-extrabold leading-tight lg:mt-10 lg:text-4xl lg:tracking-tight">Proponme un viaje</h1>
        <p className="aparece-arriba relative mt-1 text-sm text-white/80 lg:text-lg" style={{ animationDelay: "60ms" }}>
          Dime a dónde vas y te monto la ruta día a día, lista para retocar.
        </p>

        {/* Un sitio, o de un sitio a otro: como "ida" e "ida y vuelta". */}
        <div
          role="radiogroup"
          aria-label="Tipo de viaje"
          className="aparece-arriba relative mt-4 inline-flex gap-1 rounded-full bg-white/12 p-1"
          style={{ animationDelay: "100ms" }}
        >
          {(
            [
              ["destino", "Un destino", MapPin],
              ["entre", "De A a B", Route],
            ] as const
          ).map(([id, etiqueta, Icono]) => (
            <button
              key={id}
              role="radio"
              aria-checked={modo === id}
              onClick={() => setModo(id)}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                modo === id ? "bg-white text-(--color-brand)" : "text-white/85 hover:text-white"
              }`}
            >
              <Icono size={15} aria-hidden="true" /> {etiqueta}
            </button>
          ))}
        </div>

        {/* El buscador: blanco con el borde amarillo, igual que en el inicio.
            Las filas van separadas por el propio amarillo. */}
        <div
          className="aparece-arriba relative mt-4 flex flex-col gap-[3px] overflow-hidden rounded-2xl border-[3px] border-(--color-accent) bg-(--color-accent) shadow-lg"
          style={{ animationDelay: "140ms", colorScheme: "light" }}
        >
          {modo === "entre" && (
            <Fila icono={CircleDot}>
              <label className={ETIQUETA}>
                Salgo de
                <input value={origen} onChange={(e) => setOrigen(e.target.value)} placeholder="Girona, Madrid…" className={CAMPO} />
              </label>
            </Fila>
          )}
          <Fila icono={MapPin}>
            <label className={ETIQUETA}>
              {modo === "entre" ? "Llego a" : "Destino"}
              <input
                value={destino}
                onChange={(e) => setDestino(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !generando && void generar()}
                placeholder={modo === "entre" ? "Bilbao, Lisboa…" : "¿A dónde quieres ir?"}
                enterKeyHint="search"
                className={CAMPO}
              />
            </label>
          </Fila>
          <div className="grid grid-cols-[1fr_auto] gap-[3px]">
            <Fila icono={CalendarDays}>
              <label className={ETIQUETA}>
                Salida
                <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className={`${CAMPO} text-[15px]`} />
              </label>
            </Fila>
            <div className="flex items-center gap-1 bg-white px-2.5 py-2">
              <button
                onClick={() => setDias((d) => Math.max(1, d - 1))}
                disabled={dias <= 1}
                aria-label="Un día menos"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c4c4c4] text-(--color-link) disabled:opacity-35"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <span className="w-12 text-center leading-tight text-[#1a1a1a]" aria-live="polite">
                <span className="block text-lg font-bold">{dias}</span>
                <span className="block text-[11px] text-[#595959]">{dias === 1 ? "día" : "días"}</span>
              </span>
              <button
                onClick={() => setDias((d) => Math.min(MAX_DIAS, d + 1))}
                disabled={dias >= MAX_DIAS}
                aria-label="Un día más"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#c4c4c4] text-(--color-link) disabled:opacity-35"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <Fila icono={Wallet}>
            <label className={ETIQUETA}>
              Presupuesto en € (opcional)
              <input
                type="text"
                inputMode="decimal"
                value={presupuesto}
                onChange={(e) => setPresupuesto(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="Sin límite"
                className={CAMPO}
              />
            </label>
          </Fila>
        </div>
      </header>

      <div className="safe-x">
        <Opciones titulo="¿Qué te interesa?" opciones={INTERESES} elegidas={intereses} alPulsar={alternarInteres} multiple />
        <Opciones titulo="¿A qué ritmo?" opciones={RITMOS} elegidas={[ritmo]} alPulsar={setRitmo} />
        {/* De A a B es siempre en coche: no tiene sentido preguntarlo. */}
        {modo === "destino" && <Opciones titulo="¿Cómo te mueves?" opciones={TRANSPORTES} elegidas={[transporte]} alPulsar={setTransporte} />}

        <div ref={resultados} className="scroll-mt-4">
          {generando && (
            <Cargando pasos={PASOS[modo]} fase={fase} avance={avance} destino={nombreDestino} alCancelar={cancelar}>
              {reservas}
            </Cargando>
          )}

          {error && !generando && (
            <div className="aparece-arriba mt-6 rounded-(--radius-card) border-l-4 bg-(--color-surface) p-4 text-sm text-(--color-text) shadow-(--shadow-card)" style={{ borderLeftColor: "var(--color-accent)" }}>
              <p className="font-semibold">No ha salido esta vez</p>
              <p className="mt-1 text-(--color-text-muted)">{error}</p>
            </div>
          )}

          {propuesta && !generando && (
            <section className="mt-7" aria-label="Tu propuesta">
              <div
                className="aparece-arriba relative overflow-hidden rounded-(--radius-card) p-4 text-white shadow-(--shadow-card)"
                style={{ background: "linear-gradient(135deg, var(--color-navigation), var(--color-brand))" }}
              >
                <Sparkles size={64} strokeWidth={1.2} className="absolute -right-2 -top-2 text-white/15" aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-wide text-white/75">Tu propuesta</p>
                <h2 className="mt-0.5 text-xl font-extrabold leading-tight">{nombreDestino}</h2>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                    <CalendarDays size={13} aria-hidden="true" /> {dias} {dias === 1 ? "día" : "días"}
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                    <MapPin size={13} aria-hidden="true" /> {propuesta.length} sitios
                  </span>
                  {km != null && (
                    <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                      <Car size={13} aria-hidden="true" /> {km.toLocaleString("es-ES")} km
                    </span>
                  )}
                </div>
              </div>

              {reservas}

              <div className="cascada">
                {[...porDia.entries()]
                  .sort((a, b) => a[0] - b[0])
                  .map(([dia, paradas]) => (
                    <div key={dia} className="mt-5">
                      {/* El día de la semana no es adorno: es lo que decide si un
                          museo abre. Verlo aquí evita montar un lunes de cierres. */}
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-(--color-text)">Día {dia}</h3>
                        <p className="text-xs text-(--color-text-muted)">{formatDateLong(shiftISODate(fechaInicio, dia - 1))}</p>
                      </div>
                      <ul
                        className="mt-2 overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)"
                        style={{ borderColor: "var(--color-border)" }}
                      >
                        {paradas.map((p, i) => (
                          <li
                            key={`${p.name}-${i}`}
                            className={`flex items-center gap-3 px-3 py-2.5 ${i > 0 ? "border-t" : ""}`}
                            style={i > 0 ? { borderColor: "var(--color-border)" } : undefined}
                          >
                            <CategoryThumb category={p.category} heroImage={p.foto} className="h-12 w-12 rounded-xl" iconSize={20} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-(--color-text)">{p.name}</p>
                              <p className="mt-0.5 flex items-center gap-2 text-xs text-(--color-text-muted)">
                                <span>{etiquetaParada(p.category)}</span>
                                <span className="flex items-center gap-1">
                                  <Clock size={12} aria-hidden="true" /> {duracion(p.recommendedDurationMinutes)}
                                </span>
                              </p>
                            </div>
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--color-surface-muted) text-xs font-bold text-(--color-text-muted)">
                              {i + 1}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>

              <p className="mt-4 text-xs leading-relaxed text-(--color-text-muted)">
                Sale de OpenStreetMap y Wikipedia, ordenado por lo conocido que es cada sitio
                {datosDel && <> (datos ya incluidos en la app, actualizados el {new Date(datosDel).toLocaleDateString("es-ES", { day: "numeric", month: "long" })})</>}. Es un
                punto de partida: quita, añade y reordena a tu gusto.
              </p>
            </section>
          )}
        </div>
      </div>

      {/* El botón principal, siempre a mano abajo: buscar, o crear si ya hay propuesta. */}
      <div
        className="safe-x fixed inset-x-0 bottom-0 z-20 border-t bg-(--color-surface)/95 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur"
        style={{ borderColor: "var(--color-border)" }}
      >
        {propuesta && !generando ? (
            <button
              onClick={aceptar}
              className="flex w-full items-center justify-center gap-2 rounded-(--radius-control) boton-brillo bg-(--color-navigation) py-3.5 text-sm font-bold text-white shadow-lg transition-transform active:scale-[0.98]"
            >
              <Plus size={18} aria-hidden="true" /> Crear este viaje
            </button>
        ) : (
          <button
            onClick={() => void generar()}
            disabled={generando}
            className="flex w-full items-center justify-center gap-2 rounded-(--radius-control) boton-brillo bg-(--color-navigation) py-3.5 text-sm font-bold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-70"
          >
            {generando ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Wand2 size={18} aria-hidden="true" />}
            {generando ? "Preparando tu viaje…" : "Proponme un itinerario"}
          </button>
        )}
      </div>
    </div>
  );
}
