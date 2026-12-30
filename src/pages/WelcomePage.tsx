import { Logo } from "../components/Logo";
import { EnlacesEscritorio } from "../app/layout/EnlacesEscritorio";
import { ArrowLeft, BedDouble, Car, Download, Gauge, MapPinned, Pencil, Settings, Share2, Trophy, Users, Wallet, MapPin } from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { StatCard } from "../components/StatCard";
import { TarjetaReservas } from "../components/TarjetaReservas";
import { destinoDelViaje } from "../features/itinerary/alojamiento";
import { PreparaTuViaje } from "../features/viaje/PreparaTuViaje";
import { shiftISODate, toISODate } from "../utils/dates";
import { useTripStats } from "../hooks/useTripStats";
import { useTripStore } from "../stores/useTripStore";
import { useUIStore } from "../stores/useUIStore";
import { formatDateLong, formatEUR } from "../utils/format";
import { fotoDeAncho } from "../utils/fotoTamano";
import { fondoSinFoto, portadaDelViaje } from "../utils/portadaViaje";

export function WelcomePage() {
  const navigate = useNavigate();
  const trip = useTripStore((s) => s.trip);
  const stats = useTripStats();
  const stopsById = useTripStore((s) => s.stopsById);
  const openModal = useUIStore((s) => s.openModal);

  const hoy = toISODate(new Date());
  const vehiculo = [trip.vehicle.model, trip.vehicle.engine].filter(Boolean).join(" ").trim();

  /** Foto de portada: la parada con mejor valor fotográfico que tenga imagen. */
  const heroImage = useMemo(() => {
    // A la medida de la portada, no el original de varios megas. Si ninguna
    // parada tiene foto, la del destino; y si no, un fondo propio del viaje.
    return fotoDeAncho(portadaDelViaje(trip.days, stopsById), 960);
  }, [trip.days, stopsById]);

  // El salto directo al mapa lo decide ahora la raíz de la app (EntryRedirect).
  // Si siguiera aquí, entrar a propósito en el Resumen desde Mis viajes te
  // expulsaría al mapa sin dejarte verlo.

  return (
    <div className="app-shell safe-top overflow-y-auto bg-(--color-bg)">
      {/* Portada con una foto real del viaje (la de mayor valor fotográfico)
          y degradado oscuro para que el texto blanco siempre se lea. */}
      <div className="relative flex h-72 shrink-0 flex-col justify-end overflow-hidden lg:h-[22rem]">
        <div
          className="acercamiento-lento absolute inset-0 bg-cover bg-center"
          style={
            heroImage
              ? { backgroundImage: `url("${heroImage}"), ${fondoSinFoto(trip.name)}` }
              : { backgroundImage: fondoSinFoto(trip.name) }
          }
          aria-hidden="true"
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.1) 100%)" }} aria-hidden="true" />

        {/* Salida al nivel de la app. Sin esto, entrar en un viaje sería un
            callejón sin salida: no habría forma de volver a Mis viajes. */}
        <button
          onClick={() => navigate("/viajes")}
          aria-label="Volver al inicio"
          className="safe-top absolute left-3 top-3 flex h-10 w-10 touch-manipulation items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm transition-transform active:scale-95 lg:hidden"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>

        {/* En el ordenador, la barra de la web encima de la foto: marca y accesos. */}
        <div className="safe-x absolute inset-x-0 top-0 hidden items-center justify-between gap-4 bg-gradient-to-b from-black/45 to-transparent pb-8 pt-4 lg:flex">
          <Link to="/viajes" aria-label="Easy Travel: ir al inicio">
            <Logo />
          </Link>
          <EnlacesEscritorio />
        </div>

        <div className="safe-x relative pb-7 text-white">
          <p className="text-sm font-medium opacity-90">
            {formatDateLong(trip.startDate)} — {formatDateLong(trip.endDate)}
          </p>
          <h1 className="aparece-arriba mt-1 text-3xl font-extrabold tracking-tight lg:text-5xl">{trip.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 backdrop-blur-sm">
              <Users size={13} aria-hidden="true" /> {trip.travelers.length} {trip.travelers.length === 1 ? "viajero" : "viajeros"}
            </span>
            {/* Un viaje recién creado no trae coche: sin esto salía una
                etiqueta con el icono y ningún texto. */}
            {vehiculo && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 backdrop-blur-sm">
                <Car size={13} aria-hidden="true" /> {vehiculo}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* El panel sube 28px sobre la foto (-mt-7) con esquinas de 28px de
          radio. Con pt-6 el botón caía dentro de esa curva y pisaba la foto:
          hace falta separarlo más que el propio radio para que quede limpio. */}
      <div className="safe-x cascada -mt-7 rounded-t-[28px] bg-(--color-bg) pt-10 pb-6 lg:mt-0 lg:rounded-none lg:pt-8">
        {/* Con sitios en el viaje, la acción principal: ir al mapa. Sin
            ninguno no había nada que "comenzar" y el botón llevaba a un mapa
            vacío; entonces manda la lista de lo que falta. */}
        {stats.totalStops > 0 && (
          <button
            className="boton-brillo w-full rounded-(--radius-control) bg-(--color-navigation) py-3.5 text-center text-base font-bold text-white shadow-(--shadow-card) transition-transform active:scale-[0.98] lg:mx-auto lg:block lg:max-w-3xl"
            onClick={() => navigate("/mapa")}
          >
            {trip.startDate > hoy
              ? "Ver la ruta en el mapa"
              : trip.endDate < hoy
                ? "Repasar la ruta"
                : trip.currentStopId || stats.visitedStops > 0
                  ? "Continuar el viaje"
                  : "Empezar el viaje"}
          </button>
        )}

        {/* Lo que falta, en orden: sitios, hotel y gastos. */}
        <PreparaTuViaje className={`${stats.totalStops > 0 ? "mt-6" : ""} lg:mx-auto lg:max-w-3xl`} />

        {/* Vuelo y hotel a la vista: escondido en "Más" no lo encontraba nadie. */}
        {trip.days.length > 0 && (
          <TarjetaReservas
            className="mt-4 lg:mx-auto lg:max-w-3xl"
            destino={destinoDelViaje(trip.days, stopsById, trip.name)}
            ida={trip.startDate}
            vuelta={trip.endDate !== trip.startDate ? trip.endDate : undefined}
            salidaHotel={trip.endDate !== trip.startDate ? trip.endDate : shiftISODate(trip.startDate, 1)}
            adultos={trip.travelers.length || 2}
            alBuscarHotel={() => openModal({ type: "anadir-hotel" })}
          />
        )}

        {/* Progreso del viaje, para que la portada diga algo aunque ya hayas empezado. */}
        {stats.visitedStops > 0 && (
          <div className="mt-4 rounded-(--radius-card) border bg-(--color-surface) p-3.5 shadow-(--shadow-card) lg:mx-auto lg:max-w-3xl" style={{ borderColor: "var(--color-border)" }}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Tu progreso</span>
              <span className="text-(--color-text-muted)">{stats.progressPercentage}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-(--color-surface-muted)">
              <div className="barra-llena h-full rounded-full bg-(--color-progress) transition-all" style={{ width: `${stats.progressPercentage}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-(--color-text-muted)">
              {stats.visitedStops} de {stats.totalStops} paradas visitadas
            </p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-3 gap-2.5 lg:mx-auto lg:max-w-3xl lg:gap-3">
          {/* Cada tarjeta lleva a la pantalla de la que sale el dato. */}
          <StatCard icon={MapPinned} label="Días" value={String(stats.totalDays)} to="/itinerario" />
          <StatCard icon={Gauge} label="Km estimados" value={`${stats.estimatedKm}`} to="/mapa" />
          <StatCard icon={BedDouble} label="Hoteles" value={String(stats.totalHotels)} to="/itinerario?categoria=hotel" />
          {/* "Estadios" solo tiene sentido en un viaje con estadios (el de Euskadi);
              en cualquier otro viaje salía un 0 que no decía nada. */}
          {stats.totalStadiums > 0 ? (
            <StatCard icon={Trophy} label="Estadios" value={String(stats.totalStadiums)} to="/itinerario?categoria=estadio" />
          ) : (
            <StatCard icon={MapPin} label="Paradas" value={String(stats.totalStops)} to="/itinerario" />
          )}
          <StatCard icon={Wallet} label="Presupuesto" value={formatEUR(stats.budgetEUR)} to="/gastos" />
          <StatCard icon={Settings} label="Checklist" value={`${stats.checklistPercentage}%`} to="/mas/checklist" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:mx-auto lg:max-w-3xl lg:grid-cols-4 lg:gap-3">
          <ActionButton icon={Pencil} label="Editar itinerario" onClick={() => navigate("/itinerario")} />
          <ActionButton icon={Download} label="Descargar offline" onClick={() => navigate("/mas/offline")} />
          <ActionButton icon={Share2} label="Compartir" onClick={() => navigate("/mas/compartir")} />
          <ActionButton icon={Settings} label="Configuración" onClick={() => navigate("/mas/configuracion")} />
        </div>

      </div>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick }: { icon: typeof Pencil; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="levanta flex items-center justify-center gap-2 rounded-(--radius-control) border bg-(--color-surface) px-3 py-2.5 text-xs font-semibold text-(--color-text) transition-transform active:scale-[0.97] lg:py-3.5 lg:text-sm"
      style={{ borderColor: "var(--color-border)" }}
    >
      <Icon size={15} className="shrink-0 text-(--color-link)" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </button>
  );
}
