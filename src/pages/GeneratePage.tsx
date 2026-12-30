import {
  ArrowLeft,
  Building2,
  Compass,
  Earth,
  Globe2,
  Mountain,
  RefreshCw,
  ArrowRight,
  Baby,
  BedDouble,
  Binoculars,
  Bus,
  CalendarDays,
  Car,
  Check,
  CircleDot,
  Clock,
  Coffee,
  Crown,
  Footprints,
  Heart,
  Landmark,
  Loader2,
  MapPin,
  Minus,
  PartyPopper,
  PiggyBank,
  Plane,
  Plus,
  Rocket,
  Route,
  ScrollText,
  Sparkles,
  Trees,
  Umbrella,
  User,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CategoryThumb } from "../components/CategoryThumb";
import { DESTINOS_INSPIRACION, INTERESES_POR_GANA, sugerirDestinos, type Alcance, type Gana, type Sugerencia } from "../data/inspiracion";
import { FOTOS_DESTINOS } from "../data/fotosDestinos";
import { fondoSinFoto, fotoDeDestinoConocido } from "../utils/portadaViaje";
import { fotoDeAncho } from "../utils/fotoTamano";
import { useFotoRemota } from "../hooks/useFotoRemota";
import { FotoAutomaticaService } from "../services/photos/FotoAutomaticaService";
import { OfertasViaje } from "../components/OfertasViaje";
import { etiquetaParada } from "../features/itinerary/etiquetaParada";
import {
  ItineraryGeneratorService,
  ubicar,
  type FaseGeneracion,
  type Interes,
  type Ritmo,
  type SugerenciaParada,
  type Transporte,
} from "../services/generator/ItineraryGeneratorService";
import { StorageService } from "../services/storage/StorageService";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { shiftISODate, toISODate } from "../utils/dates";
import { formatDateLong, formatDateShort } from "../utils/format";
import type { NivelGasto } from "../utils/reservas";

/* ------------------------------------------------------------------------ */
/* Las preguntas                                                            */
/* ------------------------------------------------------------------------ */

interface Opcion<T> {
  id: T;
  label: string;
  icono: LucideIcon;
  pista?: string;
  /** Color propio: las opciones se distinguen sin leerlas, como en Explorar. */
  color?: string;
}

const INTERESES: Opcion<Interes>[] = [
  { id: "cultura", label: "Museos", icono: Landmark, pista: "Arte e historia", color: "#8b5cf6" },
  { id: "monumentos", label: "Monumentos", icono: ScrollText, pista: "Castillos, iglesias", color: "#6366f1" },
  { id: "gastronomia", label: "Comer bien", icono: UtensilsCrossed, pista: "Restaurantes y mercados", color: "#f08a24" },
  { id: "naturaleza", label: "Naturaleza", icono: Trees, pista: "Parques y paseos", color: "#3f9b4b" },
  { id: "playa", label: "Playa", icono: Umbrella, pista: "Arena y mar", color: "#0ea5e9" },
  { id: "ocio", label: "Miradores", icono: Binoculars, pista: "Las mejores vistas", color: "#e8476a" },
];

const RITMOS: Opcion<Ritmo>[] = [
  { id: "tranquilo", label: "Tranquilo", icono: Coffee, pista: "3 sitios al día, sin prisa", color: "#0f9f8f" },
  { id: "normal", label: "Normal", icono: Footprints, pista: "4 sitios al día", color: "#1560d4" },
  { id: "intenso", label: "A tope", icono: Rocket, pista: "6 sitios al día, verlo todo", color: "#e8476a" },
];

const TRANSPORTES: Opcion<Transporte>[] = [
  { id: "pie", label: "A pie", icono: Footprints, pista: "Todo a menos de 2 km", color: "#0f9f8f" },
  { id: "publico", label: "Bus o metro", icono: Bus, pista: "Hasta 6 km", color: "#1560d4" },
  { id: "coche", label: "En coche", icono: Car, pista: "Hasta 20 km, pueblos de alrededor", color: "#f08a24" },
];

type Grupo = "solo" | "pareja" | "amigos" | "familia";
const GRUPOS: (Opcion<Grupo> & { viajeros: number })[] = [
  { id: "solo", label: "Solo", icono: User, pista: "A mi aire", viajeros: 1, color: "#6366f1" },
  { id: "pareja", label: "En pareja", icono: Heart, pista: "Dos personas", viajeros: 2, color: "#e8476a" },
  { id: "amigos", label: "Con amigos", icono: PartyPopper, pista: "Un grupo", viajeros: 4, color: "#f08a24" },
  { id: "familia", label: "En familia", icono: Baby, pista: "Con niños o mayores", viajeros: 4, color: "#0f9f8f" },
];

const GASTOS: Opcion<NivelGasto | "nada">[] = [
  { id: "ajustado", label: "Ajustado", icono: PiggyBank, pista: "Lo más barato que esté bien", color: "#0f9f8f" },
  { id: "normal", label: "Normal", icono: Wallet, pista: "Calidad y precio", color: "#1560d4" },
  { id: "capricho", label: "Darme un capricho", icono: Crown, pista: "Hoteles de 4 y 5 estrellas", color: "#f08a24" },
  { id: "nada", label: "No lo sé aún", icono: Sparkles, pista: "Te enseño de todo", color: "#64748b" },
];

const DURACIONES = [
  { dias: 2, label: "Finde" },
  { dias: 3, label: "3 días" },
  { dias: 5, label: "5 días" },
  { dias: 7, label: "Una semana" },
];

const MAX_DIAS = 14;
/** Desde dónde sueles volar: el mismo dato que recuerda la tarjeta de vuelo y hotel. */
const CLAVE_ORIGEN = "vuelo-desde";

const GANAS: Opcion<Gana>[] = [
  { id: "playa", label: "Playa", icono: Umbrella, pista: "Sol y mar", color: "#0ea5e9" },
  { id: "montana", label: "Montaña", icono: Mountain, pista: "Aire puro y rutas", color: "#3f9b4b" },
  { id: "ciudad", label: "Ciudad", icono: Building2, pista: "Calles, tiendas, vida", color: "#6366f1" },
  { id: "naturaleza", label: "Naturaleza", icono: Trees, pista: "Paisajes y desconectar", color: "#0f9f8f" },
  { id: "cultura", label: "Cultura", icono: Landmark, pista: "Historia y museos", color: "#8b5cf6" },
  { id: "gastronomia", label: "Comer bien", icono: UtensilsCrossed, pista: "Tapas y restaurantes", color: "#f08a24" },
  { id: "fiesta", label: "Ambiente", icono: PartyPopper, pista: "Terrazas y noche", color: "#e8476a" },
];

const ALCANCES: Opcion<Alcance | "igual">[] = [
  { id: "espana", label: "Por España", icono: Car, pista: "En coche o un vuelo corto", color: "#f08a24" },
  { id: "europa", label: "Por Europa", icono: Globe2, pista: "Dos o tres horas de avión", color: "#1560d4" },
  { id: "lejos", label: "Lejos", icono: Earth, pista: "Otro continente, mejor con una semana", color: "#8b5cf6" },
  { id: "igual", label: "Me da igual", icono: Compass, pista: "Sorpréndeme", color: "#0f9f8f" },
];

/** Cuántas sugerencias se enseñan a la vez. */
const POR_TANDA = 4;

type Paso = "destino" | "ganas" | "distancia" | "sugerencias" | "fechas" | "viajeros" | "intereses" | "ritmo" | "transporte" | "presupuesto" | "reservas" | "resultado";

/** Lo que se ve mientras se monta la ruta, paso a paso. */
const PASOS_CARGA: Record<"destino" | "entre", { fase: FaseGeneracion; texto: string }[]> = {
  destino: [
    { fase: "lugar", texto: "Buscando el destino en el mapa" },
    { fase: "sitios", texto: "Reuniendo los sitios que te interesan" },
    { fase: "orden", texto: "Repartiéndolos por días" },
  ],
  entre: [
    { fase: "lugar", texto: "Buscando la salida y la llegada" },
    { fase: "ruta", texto: "Trazando la carretera" },
    { fase: "sitios", texto: "Mirando qué hay por el camino" },
    { fase: "orden", texto: "Repartiendo los días" },
  ],
};

function duracion(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/* ------------------------------------------------------------------------ */
/* Piezas                                                                   */
/* ------------------------------------------------------------------------ */

/** Una respuesta grande, para el pulgar. Al elegirla da un saltito. */
function Tarjeta({
  opcion,
  activa,
  alPulsar,
  compacta = false,
  role,
}: {
  opcion: Opcion<string>;
  activa: boolean;
  alPulsar: () => void;
  compacta?: boolean;
  role?: "radio";
}) {
  const Icono = opcion.icono;
  if (compacta && opcion.color) {
    // Baldosa de color, como las categorías de Explorar.
    return (
      <button
        onClick={alPulsar}
        role={role}
        aria-checked={role ? activa : undefined}
        aria-pressed={role ? undefined : activa}
        className={`respuesta relative flex min-h-[7rem] w-full flex-col justify-between overflow-hidden rounded-3xl p-4 text-left text-white shadow-(--shadow-card) transition-[outline-color,transform] ${
          activa ? "respuesta-activa outline-[3px] outline-offset-2 outline-(--color-accent)" : "outline-0 outline-transparent"
        }`}
        style={{ background: `linear-gradient(150deg, color-mix(in srgb, ${opcion.color} 78%, white), ${opcion.color} 55%, color-mix(in srgb, ${opcion.color} 70%, black))`, outlineStyle: "solid" }}
      >
        <Icono size={72} strokeWidth={1.2} className="pointer-events-none absolute -bottom-3 -right-3 text-white/15" aria-hidden="true" />
        <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Icono size={22} aria-hidden="true" className={activa ? "icono-salta" : undefined} />
        </span>
        <span className="relative mt-3 min-w-0">
          <span className="block text-base font-extrabold leading-tight">{opcion.label}</span>
          {opcion.pista && <span className="mt-0.5 block text-[13px] leading-snug text-white/85">{opcion.pista}</span>}
        </span>
        {activa && (
          <span className="aparece absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-(--color-accent) text-[#1a1a1a]">
            <Check size={14} strokeWidth={3} aria-hidden="true" />
          </span>
        )}
      </button>
    );
  }
  return (
    <button
      onClick={alPulsar}
      role={role}
      aria-checked={role ? activa : undefined}
      aria-pressed={role ? undefined : activa}
      className={`respuesta relative flex w-full items-center gap-3.5 rounded-3xl border-2 text-left ${compacta ? "flex-col items-start gap-2 p-4" : "p-4"} ${
        activa ? "respuesta-activa border-(--color-navigation)" : ""
      }`}
      style={
        activa
          ? { background: "color-mix(in srgb, var(--color-navigation) 10%, var(--color-surface))" }
          : { borderColor: "var(--color-border)", background: "var(--color-surface)" }
      }
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors ${
          activa || opcion.color ? "text-white" : "bg-(--color-brand-soft) text-(--color-link)"
        }`}
        style={activa ? { background: "var(--color-navigation)" } : opcion.color ? { background: opcion.color } : undefined}
      >
        <Icono size={24} aria-hidden="true" className={activa ? "icono-salta" : undefined} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold leading-tight text-(--color-text)">{opcion.label}</span>
        {opcion.pista && <span className="mt-0.5 block text-[13px] leading-snug text-(--color-text-muted)">{opcion.pista}</span>}
      </span>
      {activa && (
        <span className="aparece absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-(--color-navigation) text-white">
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </button>
  );
}

function Contador({ valor, min, max, alCambiar, unidad }: { valor: number; min: number; max: number; alCambiar: (n: number) => void; unidad: [string, string] }) {
  return (
    <div className="flex items-center justify-center gap-4">
      <button
        type="button"
        onClick={() => alCambiar(Math.max(min, valor - 1))}
        disabled={valor <= min}
        aria-label={`Un${unidad[0] === "día" ? "" : "a"} ${unidad[0]} menos`}
        className="flex h-12 w-12 items-center justify-center rounded-full border-2 text-(--color-link) transition-transform active:scale-90 disabled:opacity-35"
        style={{ borderColor: "var(--color-border)" }}
      >
        <Minus size={20} aria-hidden="true" />
      </button>
      <span className="w-24 text-center leading-tight" aria-live="polite">
        <span key={valor} className="numero-cambia block text-4xl font-extrabold text-(--color-text)">
          {valor}
        </span>
        <span className="block text-sm text-(--color-text-muted)">{valor === 1 ? unidad[0] : unidad[1]}</span>
      </span>
      <button
        type="button"
        onClick={() => alCambiar(Math.min(max, valor + 1))}
        disabled={valor >= max}
        aria-label={`Un${unidad[0] === "día" ? "" : "a"} ${unidad[0]} más`}
        className="flex h-12 w-12 items-center justify-center rounded-full border-2 text-(--color-link) transition-transform active:scale-90 disabled:opacity-35"
        style={{ borderColor: "var(--color-border)" }}
      >
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Un destino sugerido, siempre con foto: la fija de la app y, si un destino
 * no la tuviera, la de Wikipedia. Mientras carga, o si no llega, un fondo con
 * color propio del sitio (nunca el mismo azul para todos).
 */
function TarjetaDestino({ sugerencia, alElegir }: { sugerencia: Sugerencia; alElegir: () => void }) {
  const { destino, motivos } = sugerencia;
  const fija = FOTOS_DESTINOS[destino.nombre];
  const [url, setUrl] = useState<string | undefined>(() => fija ?? FotoAutomaticaService.conocida({ nombre: destino.nombre, coordinates: destino.coordinates }) ?? undefined);
  useEffect(() => {
    if (fija) return;
    let vigente = true;
    void FotoAutomaticaService.buscar({ nombre: destino.nombre, coordinates: destino.coordinates }).then((u) => {
      if (vigente && u) setUrl(u);
    });
    return () => {
      vigente = false;
    };
  }, [fija, destino.nombre, destino.coordinates]);
  const foto = useFotoRemota(url, 640);
  return (
    <button onClick={alElegir} className="respuesta group relative flex h-48 w-full flex-col justify-end overflow-hidden rounded-3xl text-left text-white shadow-(--shadow-card) lg:h-56">
      <span className="absolute inset-0" style={{ backgroundImage: fondoSinFoto(destino.nombre) }} aria-hidden="true" />
      {foto.src && (
        <img
          ref={foto.ref}
          src={foto.src}
          onLoad={foto.onLoad}
          onError={foto.onError}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 group-hover:scale-105 ${foto.cargada ? "opacity-100" : "opacity-0"}`}
        />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" aria-hidden="true" />
      <span className="relative p-4">
        <span className="block text-xs font-semibold text-white/85">{destino.zona}</span>
        <span className="block text-2xl font-extrabold leading-tight" style={{ fontFamily: "var(--font-titulos)" }}>
          {destino.nombre}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-white/90">{destino.frase}</span>
        {motivos.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1">
            {motivos.slice(0, 3).map((m) => (
              <span key={m} className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                {m}
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

/** La espera, grande, con lo que se está haciendo en cada momento. */
function Cargando({ pasos, fase, avance, destino, alCancelar }: { pasos: { fase: FaseGeneracion; texto: string }[]; fase: FaseGeneracion; avance: number; destino: string; alCancelar: () => void }) {
  const actual = Math.max(0, pasos.findIndex((p) => p.fase === fase));
  const porcentaje = Math.round(((actual + Math.min(1, avance)) / pasos.length) * 100);
  return (
    <div aria-live="polite" className="rounded-3xl border bg-(--color-surface) p-5 shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
      <div className="flex items-center gap-3">
        <span className="radar flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-(--color-navigation) text-white">
          <MapPin size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold text-(--color-text)">Montando {destino}</p>
          <p className="text-sm text-(--color-text-muted)">Un momento, casi está.</p>
        </div>
        <button onClick={alCancelar} className="control-en-linea shrink-0 text-sm font-semibold text-(--color-link)">
          Volver
        </button>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-(--color-surface-muted)">
        <div className="h-full rounded-full bg-(--color-navigation) transition-[width] duration-500 ease-out" style={{ width: `${Math.max(8, porcentaje)}%` }} />
      </div>
      <ol className="mt-4 flex flex-col gap-2.5">
        {pasos.map((p, i) => (
          <li key={p.fase} className={`flex items-center gap-2.5 text-sm ${i > actual ? "text-(--color-text-muted)" : "text-(--color-text)"}`}>
            {i < actual ? (
              <span className="aparece flex h-5 w-5 items-center justify-center rounded-full bg-[#008234] text-white">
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
  );
}

/* ------------------------------------------------------------------------ */
/* La pantalla                                                              */
/* ------------------------------------------------------------------------ */

/**
 * "Propónme un plan": pregunta a pregunta, como una conversación.
 *
 * Antes era un formulario largo (buscador, fechas, presupuesto, intereses,
 * ritmo y transporte de golpe) y había que rellenarlo todo antes de ver
 * nada. Ahora cada pantalla hace una sola pregunta, casi todas se contestan
 * con un toque y avanzan solas, y en cuanto se sabe lo necesario la ruta se
 * empieza a montar por detrás mientras se contestan las últimas
 * (presupuesto, vuelo y hotel). Al llegar al final suele estar ya lista.
 *
 * El presupuesto y los viajeros acotan además los hoteles y vuelos que se
 * ofrecen al final, en webs de reservas con la búsqueda hecha.
 */
export function GeneratePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const createTrip = useTripStore((s) => s.createTrip);
  const addStop = useTripStore((s) => s.addStop);
  const pushToast = useUIStore((s) => s.pushToast);

  // Desde "Nuevo viaje" se llega con destino, fechas y viajeros ya puestos:
  // esas preguntas se saltan.
  const desdeNuevo = params.get("auto") === "1" && (params.get("destino")?.trim().length ?? 0) >= 2;
  const nombrePedido = params.get("nombre")?.trim() ?? "";

  // --- Respuestas ---
  const [modo, setModo] = useState<"destino" | "entre">("destino");
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState(params.get("destino") ?? "");
  const [fechaInicio, setFechaInicio] = useState(() => {
    const salida = params.get("salida");
    return salida && /^\d{4}-\d{2}-\d{2}$/.test(salida) ? salida : toISODate(new Date());
  });
  const [dias, setDias] = useState(() => Math.min(MAX_DIAS, Math.max(1, Number(params.get("dias")) || 3)));
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [viajeros, setViajeros] = useState(() => Math.max(1, Number(params.get("viajeros")) || 2));
  const [intereses, setIntereses] = useState<Interes[]>([]);
  const [ritmo, setRitmo] = useState<Ritmo | null>(null);
  const [transporte, setTransporte] = useState<Transporte | null>(null);
  const [gasto, setGasto] = useState<NivelGasto | "nada" | null>(null);
  const [presupuesto, setPresupuesto] = useState("");
  const [conCifra, setConCifra] = useState(false);
  const [quiereHotel, setQuiereHotel] = useState(true);
  const [quiereVuelo, setQuiereVuelo] = useState(false);
  // "No sé a dónde ir": unas preguntas más y la app propone destinos.
  const [inspira, setInspira] = useState(false);
  const [ganas, setGanas] = useState<Gana[]>([]);
  const [alcance, setAlcance] = useState<Alcance | "igual" | null>(null);
  const [tanda, setTanda] = useState(0);
  const [origenVuelo, setOrigenVuelo] = useState(() => StorageService.get<string>(CLAVE_ORIGEN, ""));

  function cambiarOrigenVuelo(valor: string) {
    setOrigenVuelo(valor);
    StorageService.set(CLAVE_ORIGEN, valor);
  }

  // --- Por qué pregunta va ---
  const pasos: Paso[] = (
    [
      ...(desdeNuevo
        ? []
        : inspira
          ? (["destino", "ganas", "distancia", "fechas", "viajeros", "sugerencias"] as const)
          : (["destino", "fechas", "viajeros"] as const)),
      // Si vino por "No sé a dónde ir", lo que le apetece ya dice qué ver y
      // la app decide cómo moverse: dos preguntas menos.
      ...(inspira ? [] : (["intereses"] as const)),
      "ritmo",
      ...(modo === "entre" || inspira ? [] : (["transporte"] as const)),
      "presupuesto",
      "reservas",
      "resultado",
    ] as Paso[]
  );
  const location = useLocation();
  const [paso, setPaso] = useState<Paso>(pasos[0]);
  const [direccion, setDireccion] = useState<"avanza" | "vuelve">("avanza");
  const indice = Math.max(0, pasos.indexOf(paso));

  // Cada pregunta es una entrada del historial: el botón atrás del móvil (o
  // del navegador) vuelve a la pregunta anterior en vez de salir del
  // asistente y perder todo lo contestado.
  const pasoEnHistorial = (location.state as { paso?: Paso } | null)?.paso;
  useEffect(() => {
    const objetivo = pasoEnHistorial ?? pasos[0];
    if (objetivo === paso) return;
    setDireccion(pasos.indexOf(objetivo) < indice ? "vuelve" : "avanza");
    setPaso(objetivo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasoEnHistorial]);

  function mostrar(destinoPaso: Paso) {
    const a = pasos.indexOf(destinoPaso);
    setDireccion(a < indice ? "vuelve" : "avanza");
    setPaso(destinoPaso);
    navigate({ pathname: location.pathname, search: location.search }, { state: { paso: destinoPaso } });
  }
  function ir(destinoPaso: Paso) {
    mostrar(destinoPaso);
  }
  function siguiente() {
    mostrar(pasos[Math.min(pasos.length - 1, indice + 1)]);
  }
  function atras() {
    if (indice === 0) {
      if (desdeNuevo) navigate(-1);
      else navigate("/viajes");
      return;
    }
    if (paso === "resultado" && generando) cancelar();
    if (pasoEnHistorial) navigate(-1);
    else {
      setDireccion("vuelve");
      setPaso(pasos[indice - 1]);
    }
  }

  // Elegir una opción única avanza sola, con una pausa para ver el saltito.
  const temporizador = useRef<number | null>(null);
  function elegirYSeguir(aplicar: () => void) {
    aplicar();
    if (temporizador.current) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(siguiente, 320);
  }
  useEffect(() => () => {
    if (temporizador.current) window.clearTimeout(temporizador.current);
  }, []);

  // --- El destino se comprueba mientras se escribe ---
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

  // --- La ruta, montándose por detrás ---
  const [generando, setGenerando] = useState(false);
  const [fase, setFase] = useState<FaseGeneracion>("lugar");
  const [avance, setAvance] = useState(0);
  const [km, setKm] = useState<number | null>(null);
  const [datosDel, setDatosDel] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ clave: string; paradas: SugerenciaParada[] | null; error: string | null } | null>(null);
  const clave = JSON.stringify([modo, origen.trim(), destino.trim(), dias, intereses, ritmo, transporte]);
  const vigenteResultado = resultado?.clave === clave ? resultado : null;
  const propuesta = vigenteResultado?.paradas ?? null;
  const error = vigenteResultado?.error ?? null;
  const busqueda = useRef(0);
  const enCurso = useRef<string | null>(null);

  async function generar() {
    const esta = ++busqueda.current;
    const vigente = () => esta === busqueda.current;
    const alAvanzar = (f: FaseGeneracion, a = 0) => {
      if (!vigente()) return;
      setFase(f);
      setAvance(a);
    };
    enCurso.current = clave;
    const claveAhora = clave;
    setGenerando(true);
    setFase("lugar");
    setAvance(0);
    try {
      let paradas: SugerenciaParada[];
      let distancia: number | null = null;
      let fecha: string | null | undefined;
      let aviso: string | undefined;
      const ritmoElegido = ritmo ?? "normal";
      if (modo === "entre") {
        const r = await ItineraryGeneratorService.generateEntre({ origen, destino, dias, intereses, ritmo: ritmoElegido }, alAvanzar);
        paradas = r.paradas;
        distancia = r.km;
        fecha = r.datosDel;
      } else {
        ({ paradas, datosDel: fecha, nota: aviso } = await ItineraryGeneratorService.generate(
          { destino, dias, intereses, ritmo: ritmoElegido, transporte: transporte ?? (inspira ? "publico" : "pie") },
          alAvanzar,
        ));
      }
      if (!vigente()) return;
      setKm(distancia);
      setDatosDel(fecha ?? null);
      setNota(aviso ?? null);
      setResultado(
        paradas.length === 0
          ? { clave: claveAhora, paradas: null, error: `No he encontrado sitios en "${destino.trim()}", ni ampliando la búsqueda. Prueba con otro destino o con la ciudad grande más cercana.` }
          : { clave: claveAhora, paradas, error: null },
      );
    } catch (e) {
      if (vigente()) setResultado({ clave: claveAhora, paradas: null, error: (e as Error).message });
    } finally {
      if (vigente()) {
        setGenerando(false);
        enCurso.current = null;
      }
    }
  }

  function cancelar() {
    busqueda.current++;
    enCurso.current = null;
    setGenerando(false);
  }

  // En cuanto se sabe todo lo que la ruta necesita (las preguntas de después
  // solo afectan a hotel y vuelo), se empieza a montar.
  const listoParaGenerar = indice >= pasos.indexOf("presupuesto");
  useEffect(() => {
    if (!listoParaGenerar || resultado?.clave === clave || enCurso.current === clave) return;
    if (destino.trim().length < 2 || intereses.length === 0) return;
    void generar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listoParaGenerar, clave]);

  // --- Crear el viaje ---
  const ultimoDia = shiftISODate(fechaInicio, Math.max(0, dias - 1));
  const nombreDestino = modo === "entre" && origen.trim() ? `${origen.trim()} → ${destino.trim()}` : destino.trim();

  function aceptar() {
    if (!propuesta) return;
    const importe = Number(presupuesto.replace(",", "."));
    const nombre = nombrePedido || nombreDestino;
    createTrip({
      name: nombre,
      startDate: fechaInicio || toISODate(new Date()),
      dayCount: dias,
      budgetEUR: Number.isFinite(importe) && importe > 0 ? importe : 0,
      destino: modo === "destino" ? destino.trim() : undefined,
      viajeros,
    });
    const diasDelViaje = useTripStore.getState().trip.days;
    for (const s of propuesta) {
      const dia = diasDelViaje[s.dayIndex - 1];
      if (!dia) continue;
      addStop(dia.id, {
        name: s.name,
        category: s.category,
        coordinates: s.coordinates,
        recommendedDurationMinutes: s.recommendedDurationMinutes,
        heroImage: s.foto,
      });
    }
    pushToast(`Viaje "${nombre}" creado.`, "success");
    navigate("/viaje");
  }

  // --- Lo ya contestado, como píldoras que se van sumando arriba ---
  const respuestas: { paso: Paso; texto: string; icono: LucideIcon }[] = [];
  if (inspira && indice > pasos.indexOf("ganas") && ganas.length) {
    respuestas.push({ paso: "ganas", texto: ganas.map((g) => GANAS.find((o) => o.id === g)?.label).join(", "), icono: Compass });
  }
  if (inspira && indice > pasos.indexOf("distancia") && alcance) {
    respuestas.push({ paso: "distancia", texto: ALCANCES.find((a) => a.id === alcance)!.label, icono: Globe2 });
  }
  if (destino.trim() && (indice > pasos.indexOf("destino") || desdeNuevo) && (!inspira || indice > pasos.indexOf("sugerencias"))) respuestas.push({ paso: "destino", texto: nombreDestino, icono: MapPin });
  if (indice > pasos.indexOf("fechas") || desdeNuevo) respuestas.push({ paso: "fechas", texto: `${formatDateShort(fechaInicio)} · ${dias} ${dias === 1 ? "día" : "días"}`, icono: CalendarDays });
  if (indice > pasos.indexOf("viajeros") || desdeNuevo) respuestas.push({ paso: "viajeros", texto: `${viajeros} ${viajeros === 1 ? "viajero" : "viajeros"}`, icono: Users });
  if (indice > pasos.indexOf("intereses") && intereses.length) {
    respuestas.push({ paso: "intereses", texto: intereses.map((i) => INTERESES.find((o) => o.id === i)?.label).join(", "), icono: Sparkles });
  }
  if (indice > pasos.indexOf("ritmo") && ritmo) respuestas.push({ paso: "ritmo", texto: RITMOS.find((r) => r.id === ritmo)!.label, icono: Footprints });
  if (modo === "destino" && indice > pasos.indexOf("transporte") && transporte) {
    respuestas.push({ paso: "transporte", texto: TRANSPORTES.find((t) => t.id === transporte)!.label, icono: TRANSPORTES.find((t) => t.id === transporte)!.icono });
  }
  if (indice > pasos.indexOf("presupuesto") && gasto) respuestas.push({ paso: "presupuesto", texto: GASTOS.find((g) => g.id === gasto)!.label, icono: Wallet });

  // Saltar a una pregunta tocando su píldora; desde "Nuevo viaje" las tres
  // primeras no tienen pantalla, así que no se pueden tocar.
  const sePuedeTocar = (p: Paso) => pasos.includes(p);

  // --- El botón de abajo, según la pregunta ---
  let boton: { texto: string; icono?: LucideIcon; activo: boolean; accion: () => void } | null = null;
  if (paso === "destino") {
    boton = {
      texto: "Siguiente",
      activo: destino.trim().length >= 2 && (modo === "destino" || origen.trim().length >= 2),
      accion: siguiente,
    };
  } else if (paso === "ganas") boton = { texto: ganas.length ? "Siguiente" : "Elige al menos una", activo: ganas.length > 0, accion: siguiente };
  else if (paso === "fechas") boton = { texto: "Siguiente", activo: true, accion: siguiente };
  else if (paso === "viajeros" && (grupo === "amigos" || grupo === "familia")) boton = { texto: "Siguiente", activo: true, accion: siguiente };
  else if (paso === "intereses") boton = { texto: intereses.length ? "Siguiente" : "Elige al menos uno", activo: intereses.length > 0, accion: siguiente };
  else if (paso === "presupuesto" && conCifra) boton = { texto: "Siguiente", activo: true, accion: siguiente };
  else if (paso === "reservas") boton = { texto: "Ver mi plan", icono: Sparkles, activo: true, accion: siguiente };
  else if (paso === "resultado" && propuesta && !generando) boton = { texto: "Crear este viaje", icono: Plus, activo: true, accion: aceptar };

  const mesSalida = Number(fechaInicio.slice(5, 7)) || 1;
  const sugerencias = inspira ? sugerirDestinos({ ganas, alcance: alcance ?? "igual", mes: mesSalida, dias, grupo }) : [];
  const tandas = Math.max(1, Math.ceil(Math.min(sugerencias.length, 16) / POR_TANDA));
  const visibles = sugerencias.slice((tanda % tandas) * POR_TANDA, (tanda % tandas) * POR_TANDA + POR_TANDA);

  function elegirDestino(s: Sugerencia) {
    elegirYSeguir(() => {
      setDestino(s.destino.nombre);
      setModo("destino");
      // Fuera de la península, el vuelo ya viene marcado.
      setQuiereVuelo(s.destino.alcance !== "espana" || /Mallorca|Menorca|Baleares|Tenerife|Canaria/.test(s.destino.zona));
      // Lo que le apetecía ya dice qué ver: se deja marcado y lo puede cambiar.
      if (intereses.length === 0) {
        const deGanas = [...new Set(ganas.flatMap((g) => INTERESES_POR_GANA[g]))];
        setIntereses(deGanas.length ? deGanas : ["cultura", "gastronomia"]);
      }
    });
  }

  const porcentaje = paso === "resultado" ? 100 : Math.round((indice / (pasos.length - 1)) * 100);
  const nivel = gasto && gasto !== "nada" ? gasto : null;

  // El aviso de abajo en las últimas preguntas: la ruta se está montando.
  const avisoRuta =
    listoParaGenerar && paso !== "resultado" ? (
      <div className="aparece-arriba mt-6 flex items-center gap-3 rounded-2xl bg-(--color-surface-muted) px-4 py-3 text-sm" aria-live="polite">
        {generando ? (
          <>
            <Loader2 size={18} className="shrink-0 animate-spin text-(--color-link)" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-(--color-text)">
              Mientras contestas, monto tu ruta por <b>{destino.trim()}</b>…
            </span>
          </>
        ) : propuesta ? (
          <>
            <span className="aparece flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#008234] text-white">
              <Check size={12} strokeWidth={3} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-(--color-text)">
              Tu ruta está lista: <b>{propuesta.length} sitios</b> en {dias} {dias === 1 ? "día" : "días"}.
            </span>
          </>
        ) : error ? (
          <span className="min-w-0 flex-1 text-(--color-text-muted)">
            {error}
            {inspira && (
              <button onClick={() => ir("sugerencias")} className="control-en-linea ml-1 font-semibold text-(--color-link)">
                Elegir otro destino
              </button>
            )}
          </span>
        ) : null}
      </div>
    ) : null;

  const portadaPlan = fotoDeAncho(
    (modo === "destino" ? fotoDeDestinoConocido(destino.trim()) : undefined) ?? propuesta?.find((p) => p.foto)?.foto,
    960,
  );
  const porDia = new Map<number, SugerenciaParada[]>();
  for (const p of propuesta ?? []) porDia.set(p.dayIndex, [...(porDia.get(p.dayIndex) ?? []), p]);

  return (
    <div className="flex h-dvh flex-col bg-(--color-bg)">
      {/* Cabecera: atrás, avance y lo ya contestado. */}
      <header className="cabecera-marca safe-x relative shrink-0 overflow-hidden rounded-b-[28px] bg-(--color-brand) pb-4 pt-[calc(env(safe-area-inset-top)+10px)] text-white">
        <span className="luz-cabecera luz-1" aria-hidden="true" />
        <span className="luz-cabecera luz-2" aria-hidden="true" />
        <div className="relative mx-auto max-w-2xl">
          <div className="flex items-center gap-2">
            <button onClick={atras} aria-label={indice === 0 ? "Salir" : "Pregunta anterior"} className="-ml-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <span className="flex-1 text-center text-sm font-semibold text-white/90">
              {paso === "resultado" ? "Tu plan" : `Pregunta ${indice + 1}`}
            </span>
            <button onClick={() => navigate("/viajes")} aria-label="Cerrar" className="-mr-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label="Avance">
            <div className="h-full rounded-full bg-(--color-accent) transition-[width] duration-500" style={{ width: `${Math.max(4, porcentaje)}%`, transitionTimingFunction: "var(--ease-muelle)" }} />
          </div>
          {respuestas.length > 0 && (
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {respuestas.map((r) => {
                const tocable = sePuedeTocar(r.paso);
                return (
                  <button
                    key={r.paso}
                    disabled={!tocable}
                    onClick={() => ir(r.paso)}
                    className="pildora-respuesta flex max-w-[14rem] shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition-colors enabled:hover:bg-white/25"
                  >
                    <r.icono size={12} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{r.texto}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* La pregunta: entra deslizando desde la derecha al avanzar y desde la izquierda al volver. */}
      <main className="safe-x flex-1 overflow-y-auto">
        <div key={paso} className={`mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+112px)] pt-6 lg:pt-10 ${direccion === "avanza" ? "pregunta-avanza" : "pregunta-vuelve"}`}>
          {paso === "destino" && (
            <>
              <h1 className="titulo-pregunta">¿A dónde te apetece ir?</h1>
              <p className="subtitulo-pregunta">Una ciudad, una región o un país.</p>
              <div role="radiogroup" aria-label="Tipo de viaje" className="mt-5 inline-flex gap-1 rounded-full bg-(--color-surface-muted) p-1">
                {(
                  [
                    ["destino", "Un destino", MapPin],
                    ["entre", "De A a B en coche", Route],
                  ] as const
                ).map(([id, etiqueta, Icono]) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={modo === id}
                    onClick={() => setModo(id)}
                    className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                      modo === id ? "bg-(--color-surface) text-(--color-link) shadow" : "text-(--color-text-muted)"
                    }`}
                  >
                    <Icono size={15} aria-hidden="true" /> {etiqueta}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2.5">
                {modo === "entre" && (
                  <label className="campo-pregunta aparece-arriba">
                    <CircleDot size={22} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
                    <span className="sr-only">Salgo de</span>
                    <input value={origen} onChange={(e) => setOrigen(e.target.value)} placeholder="Salgo de… (Girona, Madrid)" className="min-w-0 flex-1 bg-transparent focus:outline-none" />
                  </label>
                )}
                <label className="campo-pregunta">
                  <MapPin size={22} className="shrink-0 text-(--color-link)" aria-hidden="true" />
                  <span className="sr-only">{modo === "entre" ? "Llego a" : "Destino"}</span>
                  <input
                    value={destino}
                    onChange={(e) => {
                      setDestino(e.target.value);
                      setInspira(false);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && boton?.activo && siguiente()}
                    placeholder={modo === "entre" ? "Llego a… (Bilbao, Lisboa)" : "Bilbao, Lisboa, Toscana…"}
                    enterKeyHint="next"
                    autoFocus
                    className="min-w-0 flex-1 bg-transparent focus:outline-none"
                  />
                </label>
              </div>
              <p className="mt-2 min-h-5 text-sm" aria-live="polite">
                {encontrado === "buscando" && (
                  <span className="flex items-center gap-1.5 text-(--color-text-muted)">
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Buscando {destino.trim()}…
                  </span>
                )}
                {encontrado === "si" && (
                  <span className="aparece flex items-center gap-1.5 font-semibold text-(--color-success)">
                    <Check size={15} aria-hidden="true" /> {destino.trim()} está en el mapa
                  </span>
                )}
                {encontrado === "no" && <span className="text-(--color-text-muted)">No encuentro "{destino.trim()}": prueba con el nombre de la ciudad.</span>}
              </p>
              {modo === "destino" && (
                <div className="aparece-arriba mt-6" style={{ animationDelay: "120ms" }}>
                  <div className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-(--color-text-muted)">
                    <span className="h-px flex-1 bg-(--color-border)" /> o bien <span className="h-px flex-1 bg-(--color-border)" />
                  </div>
                  <Tarjeta
                    opcion={{ id: "nose", label: "No sé a dónde ir", icono: Compass, pista: "Te hago unas preguntas y te propongo los sitios que mejor te encajan" }}
                    activa={false}
                    alPulsar={() => {
                      setInspira(true);
                      setDestino("");
                      setDireccion("avanza");
                      setPaso("ganas");
                      navigate({ pathname: location.pathname, search: location.search }, { state: { paso: "ganas" } });
                    }}
                  />
                </div>
              )}
            </>
          )}

          {paso === "ganas" && (
            <>
              <h1 className="titulo-pregunta">¿Qué te apetece?</h1>
              <p className="subtitulo-pregunta">Elige una o varias. Con esto empiezo a buscarte sitio.</p>
              <div role="group" aria-label="Qué te apetece" className="cascada mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {GANAS.map((o) => (
                  <Tarjeta key={o.id} compacta opcion={o} activa={ganas.includes(o.id)} alPulsar={() => setGanas((prev) => (prev.includes(o.id) ? prev.filter((g) => g !== o.id) : [...prev, o.id]))} />
                ))}
              </div>
            </>
          )}

          {paso === "distancia" && (
            <>
              <h1 className="titulo-pregunta">¿Cómo de lejos?</h1>
              <p className="subtitulo-pregunta">
                Ya tengo {sugerirDestinos({ ganas, alcance: "igual", mes: mesSalida, dias: 7 }).filter((s) => s.puntos >= 5).length} sitios que encajan con lo que te apetece.
              </p>
              <div role="radiogroup" aria-label="Distancia" className="cascada mt-5 grid gap-2.5 sm:grid-cols-2">
                {ALCANCES.map((o) => (
                  <Tarjeta key={o.id} role="radio" opcion={o} activa={alcance === o.id} alPulsar={() => elegirYSeguir(() => setAlcance(o.id))} />
                ))}
              </div>
            </>
          )}

          {paso === "sugerencias" && (
            <>
              <h1 className="titulo-pregunta">Te encajarían estos</h1>
              <p className="subtitulo-pregunta">
                Para {dias} {dias === 1 ? "día" : "días"} desde el {formatDateLong(fechaInicio)}. Toca el que más te guste.
              </p>
              {visibles.length === 0 && (
                <div className="aparece-arriba mt-5 rounded-3xl bg-(--color-surface) p-5 text-(--color-text) shadow-(--shadow-card)">
                  <p className="text-lg font-extrabold">No tengo nada que encaje del todo</p>
                  <p className="mt-1 text-sm text-(--color-text-muted)">
                    {alcance === "lejos" && dias < 5
                      ? "Para irte tan lejos hacen falta al menos 5 días: el vuelo se come el viaje."
                      : "Con todo lo que me has pedido a la vez no me sale ningún sitio en esa época."}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {alcance === "lejos" && dias < 5 && (
                      <button onClick={() => setDias(7)} className="rounded-full bg-(--color-navigation) px-4 py-2 text-sm font-semibold text-white">
                        Que sea una semana
                      </button>
                    )}
                    {alcance !== "igual" && (
                      <button onClick={() => setAlcance("igual")} className="rounded-full border-2 border-(--color-navigation) px-4 py-1.5 text-sm font-semibold text-(--color-link)">
                        Me da igual la distancia
                      </button>
                    )}
                    <button onClick={() => ir("ganas")} className="rounded-full border-2 border-(--color-border) px-4 py-1.5 text-sm font-semibold text-(--color-text)">
                      Cambiar lo que me apetece
                    </button>
                  </div>
                </div>
              )}
              <div key={tanda} className="cascada mt-5 grid gap-3 sm:grid-cols-2">
                {visibles.map((s) => (
                  <TarjetaDestino key={s.destino.nombre} sugerencia={s} alElegir={() => elegirDestino(s)} />
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                {tandas > 1 && (
                  <button onClick={() => setTanda((t) => t + 1)} className="control-en-linea flex items-center gap-1.5 text-sm font-semibold text-(--color-link)">
                    <RefreshCw size={15} aria-hidden="true" /> Enséñame otros
                  </button>
                )}
                <button onClick={() => ir("destino")} className="control-en-linea text-sm font-semibold text-(--color-text-muted)">
                  Prefiero escribir el destino
                </button>
              </div>
              <p className="sr-only">Elegidos entre {DESTINOS_INSPIRACION.length} destinos</p>
            </>
          )}

          {paso === "fechas" && (
            <>
              <h1 className="titulo-pregunta">¿Cuándo y cuántos días?</h1>
              <p className="subtitulo-pregunta">Con la fecha sé qué estará abierto y qué tiempo hará.</p>
              <label className="campo-pregunta mt-5">
                <CalendarDays size={22} className="shrink-0 text-(--color-link)" aria-hidden="true" />
                <span className="sr-only">Salida</span>
                <input type="date" value={fechaInicio} onChange={(e) => e.target.value && setFechaInicio(e.target.value)} className="min-w-0 flex-1 bg-transparent focus:outline-none" />
              </label>
              <div className="cascada mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DURACIONES.map((d) => (
                  <button
                    key={d.dias}
                    onClick={() => setDias(d.dias)}
                    aria-pressed={dias === d.dias}
                    className={`respuesta rounded-2xl border-2 px-3 py-3 text-center text-sm font-bold ${dias === d.dias ? "respuesta-activa border-(--color-navigation) text-(--color-link)" : "text-(--color-text)"}`}
                    style={dias === d.dias ? { background: "color-mix(in srgb, var(--color-navigation) 10%, var(--color-surface))" } : { borderColor: "var(--color-border)", background: "var(--color-surface)" }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="mt-6">
                <Contador valor={dias} min={1} max={MAX_DIAS} alCambiar={setDias} unidad={["día", "días"]} />
              </div>
              <p className="mt-3 text-center text-sm text-(--color-text-muted)">
                Del {formatDateLong(fechaInicio)} al {formatDateLong(ultimoDia)}
              </p>
            </>
          )}

          {paso === "viajeros" && (
            <>
              <h1 className="titulo-pregunta">¿Con quién vas?</h1>
              <p className="subtitulo-pregunta">Para buscar habitaciones y vuelos para todos.</p>
              <div role="radiogroup" aria-label="Con quién vas" className="cascada mt-5 grid gap-2.5 sm:grid-cols-2">
                {GRUPOS.map((g) => (
                  <Tarjeta
                    key={g.id}
                    role="radio"
                    opcion={g}
                    activa={grupo === g.id}
                    alPulsar={() => {
                      if (g.id === "solo" || g.id === "pareja") {
                        elegirYSeguir(() => {
                          setGrupo(g.id);
                          setViajeros(g.viajeros);
                        });
                      } else {
                        setGrupo(g.id);
                        if (grupo !== g.id) setViajeros(Math.max(3, g.viajeros));
                      }
                    }}
                  />
                ))}
              </div>
              {(grupo === "amigos" || grupo === "familia") && (
                <div className="aparece-arriba mt-6">
                  <p className="mb-3 text-center text-sm font-semibold text-(--color-text)">¿Cuántos sois?</p>
                  <Contador valor={viajeros} min={2} max={12} alCambiar={setViajeros} unidad={["persona", "personas"]} />
                </div>
              )}
            </>
          )}

          {paso === "intereses" && (
            <>
              <h1 className="titulo-pregunta">¿Qué te apetece ver?</h1>
              <p className="subtitulo-pregunta">Elige todo lo que quieras.</p>
              <div role="group" aria-label="Qué te interesa" className="cascada mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {INTERESES.map((o) => (
                  <Tarjeta
                    key={o.id}
                    compacta
                    opcion={o}
                    activa={intereses.includes(o.id)}
                    alPulsar={() => setIntereses((prev) => (prev.includes(o.id) ? prev.filter((i) => i !== o.id) : [...prev, o.id]))}
                  />
                ))}
              </div>
            </>
          )}

          {paso === "ritmo" && (
            <>
              <h1 className="titulo-pregunta">¿A qué ritmo?</h1>
              <p className="subtitulo-pregunta">Cuántas cosas quieres ver cada día.</p>
              <div role="radiogroup" aria-label="Ritmo" className="cascada mt-5 grid gap-2.5">
                {RITMOS.map((o) => (
                  <Tarjeta key={o.id} role="radio" opcion={o} activa={ritmo === o.id} alPulsar={() => elegirYSeguir(() => setRitmo(o.id))} />
                ))}
              </div>
            </>
          )}

          {paso === "transporte" && (
            <>
              <h1 className="titulo-pregunta">¿Cómo te vas a mover?</h1>
              <p className="subtitulo-pregunta">Así no te propongo sitios a los que no llegas.</p>
              <div role="radiogroup" aria-label="Transporte" className="cascada mt-5 grid gap-2.5">
                {TRANSPORTES.map((o) => (
                  <Tarjeta key={o.id} role="radio" opcion={o} activa={transporte === o.id} alPulsar={() => elegirYSeguir(() => setTransporte(o.id))} />
                ))}
              </div>
            </>
          )}

          {paso === "presupuesto" && (
            <>
              <h1 className="titulo-pregunta">¿Cuánto quieres gastar?</h1>
              <p className="subtitulo-pregunta">Para enseñarte hoteles que encajen.</p>
              <div role="radiogroup" aria-label="Presupuesto" className="cascada mt-5 grid gap-2.5 sm:grid-cols-2">
                {GASTOS.map((o) => (
                  <Tarjeta
                    key={o.id}
                    role="radio"
                    opcion={o}
                    activa={gasto === o.id}
                    alPulsar={() => (conCifra ? setGasto(o.id) : elegirYSeguir(() => setGasto(o.id)))}
                  />
                ))}
              </div>
              {conCifra ? (
                <label className="campo-pregunta aparece-arriba mt-4">
                  <Wallet size={22} className="shrink-0 text-(--color-link)" aria-hidden="true" />
                  <span className="sr-only">Presupuesto total en euros</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={presupuesto}
                    onChange={(e) => setPresupuesto(e.target.value.replace(/[^\d.,]/g, ""))}
                    placeholder="Total para el viaje, en €"
                    autoFocus
                    className="min-w-0 flex-1 bg-transparent focus:outline-none"
                  />
                </label>
              ) : (
                <button onClick={() => setConCifra(true)} className="control-en-linea mt-4 text-sm font-semibold text-(--color-link)">
                  Prefiero poner una cifra
                </button>
              )}
              {avisoRuta}
            </>
          )}

          {paso === "reservas" && (
            <>
              <h1 className="titulo-pregunta">¿Te busco hotel y vuelo?</h1>
              <p className="subtitulo-pregunta">Te lo dejo buscado en las webs de reservas, con tus fechas y para {viajeros} {viajeros === 1 ? "persona" : "personas"}.</p>
              <div className="cascada mt-5 grid gap-2.5 sm:grid-cols-2">
                <Tarjeta
                  opcion={{ id: "hotel", label: "Hotel", icono: BedDouble, pista: dias > 1 ? `${dias - 1} ${dias === 2 ? "noche" : "noches"} en ${destino.trim()}` : `Una noche en ${destino.trim()}` }}
                  activa={quiereHotel}
                  alPulsar={() => setQuiereHotel((v) => !v)}
                />
                <Tarjeta
                  opcion={{ id: "vuelo", label: "Vuelo", icono: Plane, pista: `Ida${dias > 1 && modo === "destino" ? " y vuelta" : ""} a ${modo === "entre" ? origen.trim() : destino.trim()}` }}
                  activa={quiereVuelo}
                  alPulsar={() => setQuiereVuelo((v) => !v)}
                />
              </div>
              {quiereVuelo && (
                <label className="campo-pregunta aparece-arriba mt-4">
                  <Plane size={22} className="shrink-0 text-(--color-link)" aria-hidden="true" />
                  <span className="sr-only">Vuelas desde</span>
                  <input value={origenVuelo} onChange={(e) => cambiarOrigenVuelo(e.target.value)} placeholder="¿Desde dónde vuelas?" className="min-w-0 flex-1 bg-transparent focus:outline-none" />
                </label>
              )}
              {avisoRuta}
            </>
          )}

          {paso === "resultado" && (
            <>
              {generando && <Cargando pasos={PASOS_CARGA[modo]} fase={fase} avance={avance} destino={nombreDestino} alCancelar={atras} />}

              {error && !generando && (
                <div className="aparece-arriba rounded-3xl border-l-4 bg-(--color-surface) p-5 text-(--color-text) shadow-(--shadow-card)" style={{ borderLeftColor: "var(--color-accent)" }}>
                  <p className="text-lg font-extrabold">No ha salido esta vez</p>
                  <p className="mt-1 text-sm text-(--color-text-muted)">{error}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {inspira ? (
                      <button onClick={() => ir("sugerencias")} className="rounded-full bg-(--color-navigation) px-4 py-2 text-sm font-semibold text-white">
                        Elegir otro destino
                      </button>
                    ) : (
                      <button onClick={() => ir(pasos.includes("intereses") ? "intereses" : "destino")} className="rounded-full bg-(--color-navigation) px-4 py-2 text-sm font-semibold text-white">
                        Cambiar mis gustos
                      </button>
                    )}
                    <button onClick={() => void generar()} className="rounded-full border-2 border-(--color-navigation) px-4 py-1.5 text-sm font-semibold text-(--color-link)">
                      Reintentar
                    </button>
                  </div>
                </div>
              )}

              {propuesta && !generando && (
                <section aria-label="Tu propuesta">
                  <div
                    className="revela-plan relative flex min-h-48 flex-col justify-end overflow-hidden rounded-3xl bg-cover bg-center p-5 text-white shadow-(--shadow-card) lg:min-h-60"
                    style={{ backgroundImage: [portadaPlan ? `url("${portadaPlan}")` : null, fondoSinFoto(destino.trim())].filter(Boolean).join(", ") }}
                  >
                    <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/5" aria-hidden="true" />
                    <span className="relative">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Tu plan está listo</p>
                    <h1 className="mt-0.5 text-2xl font-extrabold leading-tight lg:text-3xl">{nombreDestino}</h1>
                    <div className="cascada mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
                        <CalendarDays size={13} aria-hidden="true" /> {dias} {dias === 1 ? "día" : "días"}
                      </span>
                      <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
                        <MapPin size={13} aria-hidden="true" /> {propuesta.length} sitios
                      </span>
                      <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
                        <Users size={13} aria-hidden="true" /> {viajeros}
                      </span>
                      {km != null && (
                        <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
                          <Car size={13} aria-hidden="true" /> {km.toLocaleString("es-ES")} km
                        </span>
                      )}
                    </div>
                    </span>
                  </div>
                  {nota && (
                    <p className="aparece-arriba mt-3 flex items-start gap-2 rounded-2xl bg-(--color-surface-muted) px-4 py-3 text-sm text-(--color-text)">
                      <Sparkles size={16} className="mt-0.5 shrink-0 text-(--color-link)" aria-hidden="true" /> {nota}
                    </p>
                  )}

                  <h2 className="mt-7 text-lg font-extrabold text-(--color-text)">Día a día</h2>
                  <div className="cascada">
                    {[...porDia.entries()]
                      .sort((a, b) => a[0] - b[0])
                      .map(([dia, paradas]) => (
                        <div key={dia} className="mt-4">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-base font-bold text-(--color-text)">Día {dia}</h3>
                            <p className="text-xs text-(--color-text-muted)">{formatDateLong(shiftISODate(fechaInicio, dia - 1))}</p>
                          </div>
                          <ul className="mt-2 overflow-hidden rounded-(--radius-card) border bg-(--color-surface) shadow-(--shadow-card)" style={{ borderColor: "var(--color-border)" }}>
                            {paradas.map((p, i) => (
                              <li key={`${p.name}-${i}`} className={`flex items-center gap-3 px-3 py-2.5 ${i > 0 ? "border-t" : ""}`} style={i > 0 ? { borderColor: "var(--color-border)" } : undefined}>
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
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--color-surface-muted) text-xs font-bold text-(--color-text-muted)">{i + 1}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                  </div>

                  {(quiereHotel || quiereVuelo) && (
                    <>
                      <h2 className="mt-7 text-lg font-extrabold text-(--color-text)">Reserva tu viaje</h2>
                      <OfertasViaje
                        className="aparece-arriba mt-2"
                        destinoHotel={destino.trim()}
                        destinoVuelo={modo === "entre" ? origen.trim() : destino.trim()}
                        origen={origenVuelo}
                        alCambiarOrigen={cambiarOrigenVuelo}
                        ida={fechaInicio}
                        vuelta={modo === "entre" || dias <= 1 ? undefined : ultimoDia}
                        salidaHotel={dias <= 1 ? shiftISODate(fechaInicio, 1) : ultimoDia}
                        viajeros={viajeros}
                        nivel={nivel}
                        hotel={quiereHotel}
                        vuelo={quiereVuelo}
                      />
                    </>
                  )}

                  {!quiereHotel && !quiereVuelo && (
                    <button onClick={() => ir("reservas")} className="control-en-linea mt-5 flex items-center gap-1.5 text-sm font-semibold text-(--color-link)">
                      <BedDouble size={15} aria-hidden="true" /> ¿Al final necesitas hotel o vuelo?
                    </button>
                  )}

                  <p className="mt-4 text-xs leading-relaxed text-(--color-text-muted)">
                    Sale de OpenStreetMap y Wikipedia, ordenado por lo conocido que es cada sitio
                    {datosDel && <> (datos incluidos en la app, del {new Date(datosDel).toLocaleDateString("es-ES", { day: "numeric", month: "long" })})</>}. Es un punto de
                    partida: quita, añade y reordena a tu gusto.
                  </p>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      {boton && (
        <div className="safe-x fixed inset-x-0 bottom-0 z-20 border-t bg-(--color-surface)/95 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur" style={{ borderColor: "var(--color-border)" }}>
          <div className="mx-auto max-w-2xl">
            <button
              key={boton.texto}
              onClick={boton.accion}
              disabled={!boton.activo}
              className="boton-brillo flex w-full items-center justify-center gap-2 rounded-(--radius-control) bg-(--color-navigation) py-3.5 text-base font-bold text-white shadow-lg transition-[transform,opacity] active:scale-[0.98] disabled:opacity-50"
            >
              {boton.icono && <boton.icono size={18} aria-hidden="true" />}
              {boton.texto}
              {!boton.icono && boton.activo && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
