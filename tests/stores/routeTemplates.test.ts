import { beforeEach, describe, expect, it } from "vitest";
import { TODAS_LAS_RUTAS as ROUTE_TEMPLATES, getRouteTemplate } from "../../src/data/routeTemplates.data";
import { useTripStore } from "../../src/stores/useTripStore";

beforeEach(() => {
  useTripStore.getState().resetAllData();
});

describe("catálogo de rutas", () => {
  it("every stop belongs to a day the route actually has", () => {
    for (const ruta of ROUTE_TEMPLATES) {
      for (const parada of ruta.stops) {
        expect(parada.dayIndex).toBeGreaterThanOrEqual(1);
        expect(parada.dayIndex).toBeLessThanOrEqual(ruta.dayCount);
      }
    }
  });

  it("has plausible coordinates, so a bad paste is caught", () => {
    // El catálogo ya da la vuelta al mundo (de Islandia a Nueva Zelanda), así
    // que aquí sólo se cazan valores imposibles y el típico 0,0 de un dato
    // vacío. Los homónimos los caza la prueba de abajo.
    for (const ruta of ROUTE_TEMPLATES) {
      for (const { name, coordinates } of ruta.stops) {
        expect(Math.abs(coordinates.latitude), `${name} latitud`).toBeLessThan(72);
        expect(Math.abs(coordinates.longitude), `${name} longitud`).toBeLessThanOrEqual(180);
        expect(Math.abs(coordinates.latitude) + Math.abs(coordinates.longitude), `${name} en 0,0`).toBeGreaterThan(0.5);
      }
    }
  });

  it("never jumps across a continent between two stops of the same route", () => {
    // Un "San José" resuelto en otra provincia, o un pueblo francés homónimo
    // a 600 km, pasa la prueba anterior. Ésta no: en Europa ninguna parada
    // queda a más de 420 km de la anterior (la más larga real es Essaouira →
    // Casablanca, unos 310). Fuera de Europa los países son más grandes y
    // hay tramos en avión: hasta 800 km. Los trenes de largo recorrido
    // (California Zephyr, The Ghan) hacen etapas de más de mil.
    const rad = (x: number) => (x * Math.PI) / 180;
    const enEuropa = (r: (typeof ROUTE_TEMPLATES)[number]) =>
      r.stops.every(({ coordinates: c }) => c.latitude > 27 && c.latitude < 72 && c.longitude > -25 && c.longitude < 30);
    for (const ruta of ROUTE_TEMPLATES) {
      const limite = ruta.tipo === "tren" || ruta.tipo === "barco" ? 1700 : enEuropa(ruta) ? 420 : 800;
      for (let i = 1; i < ruta.stops.length; i++) {
        const a = ruta.stops[i - 1].coordinates;
        const b = ruta.stops[i].coordinates;
        const h =
          Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
          Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
        const km = 12742 * Math.asin(Math.sqrt(h));
        expect(km, `${ruta.name}: ${ruta.stops[i - 1].name} → ${ruta.stops[i].name}`).toBeLessThan(limite);
      }
    }
  });

  it("has no duplicated stop names within a route", () => {
    for (const ruta of ROUTE_TEMPLATES) {
      const nombres = ruta.stops.map((s) => s.name);
      expect(new Set(nombres).size, `${ruta.name} repite paradas`).toBe(nombres.length);
    }
  });

  it("gives every route a unique id", () => {
    const ids = ROUTE_TEMPLATES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("starts and ends with a stop and never leaves long gaps", () => {
    // Un día sin parada puede ser a propósito (el segundo día en Tokio), pero
    // nunca el primero ni el último, y nunca tres seguidos: eso sería una
    // parada que se perdió al geocodificar. A pie sí puede haber varios
    // días de marcha seguidos durmiendo en refugios.
    for (const ruta of ROUTE_TEMPLATES) {
      const conParada = (dia: number) => ruta.stops.some((s) => s.dayIndex === dia);
      expect(conParada(1), `${ruta.name} día 1`).toBe(true);
      expect(conParada(ruta.dayCount), `${ruta.name} último día`).toBe(true);
      if (ruta.tipo === "a-pie") continue;
      let seguidos = 0;
      for (let dia = 1; dia <= ruta.dayCount; dia++) {
        seguidos = conParada(dia) ? 0 : seguidos + 1;
        expect(seguidos, `${ruta.name}: días vacíos seguidos hasta el ${dia}`).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("createTripFromTemplate", () => {
  const costaBrava = () => getRouteTemplate("ruta-costa-brava")!;

  it("creates a trip with the route's days and stops", () => {
    const ruta = costaBrava();
    useTripStore.getState().createTripFromTemplate(ruta, "2027-05-10");

    const { trip, stopsById } = useTripStore.getState();
    expect(trip.name).toBe(ruta.name);
    expect(trip.days).toHaveLength(ruta.dayCount);
    expect(Object.keys(stopsById)).toHaveLength(ruta.stops.length);
    expect(trip.days[0].date).toBe("2027-05-10");
  });

  it("puts each stop on its own day, in order", () => {
    const ruta = costaBrava();
    useTripStore.getState().createTripFromTemplate(ruta, "2027-05-10");
    const { trip, stopsById } = useTripStore.getState();

    for (const [posicion, dia] of trip.days.entries()) {
      // Los días se numeran desde 0, como el viaje de la semilla; la plantilla, desde 1.
      expect(dia.index).toBe(posicion);
      const esperadas = ruta.stops.filter((s) => s.dayIndex === posicion + 1).map((s) => s.name);
      const reales = dia.stopIds.map((id) => stopsById[id].name);
      expect(reales).toEqual(esperadas);
    }
  });

  it("does not touch the catalogue: the copy gets fresh ids", () => {
    const ruta = costaBrava();
    const antes = JSON.stringify(ruta);
    useTripStore.getState().createTripFromTemplate(ruta, "2027-05-10");

    expect(JSON.stringify(getRouteTemplate("ruta-costa-brava"))).toBe(antes);
    for (const id of Object.keys(useTripStore.getState().stopsById)) {
      expect(id.startsWith("stop-")).toBe(true);
    }
  });

  it("copies a train or walking route with that way of getting around", () => {
    const tren = getRouteTemplate("ruta-tren-bernina")!;
    useTripStore.getState().createTripFromTemplate(tren, "2027-05-10");
    const paradas = useTripStore.getState().trip.days.flatMap((d) => d.stopIds.map((id) => useTripStore.getState().stopsById[id]));
    expect(paradas[0].modoLlegada).toBeUndefined();
    expect(paradas.slice(1).every((p) => p.modoLlegada === "tren")).toBe(true);

    useTripStore.getState().createTripFromTemplate(getRouteTemplate("ruta-pie-camino-frances")!, "2027-05-10");
    const aPie = Object.values(useTripStore.getState().stopsById);
    expect(aPie.filter((p) => p.modoLlegada === "pie")).toHaveLength(aPie.length - 1);
  });

  it("archives the previous trip instead of overwriting it", () => {
    const anteriorId = useTripStore.getState().trip.id;
    useTripStore.getState().createTripFromTemplate(costaBrava(), "2027-05-10");

    const viajes = useTripStore.getState().listTrips();
    expect(viajes).toHaveLength(2);
    expect(viajes.some((v) => v.id === anteriorId)).toBe(true);
  });

  it("keeps Euskadi's stops intact when switching back", () => {
    const anteriorId = useTripStore.getState().trip.id;
    const paradasAntes = Object.keys(useTripStore.getState().stopsById).length;

    useTripStore.getState().createTripFromTemplate(costaBrava(), "2027-05-10");
    useTripStore.getState().switchTrip(anteriorId);

    expect(Object.keys(useTripStore.getState().stopsById)).toHaveLength(paradasAntes);
  });
});
