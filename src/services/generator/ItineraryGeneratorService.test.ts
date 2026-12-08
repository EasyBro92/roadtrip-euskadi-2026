import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../geocoding/GeocodingService", () => ({
  GeocodingService: { search: vi.fn(async () => [{ coordinates: { latitude: 40.4168, longitude: -3.7038 } }]) },
}));

vi.mock("../routing/RoutingService", () => ({
  RoutingService: {
    routeBetweenStops: vi.fn(async () => ({
      geometry: [
        { latitude: 43.26, longitude: -2.93 },
        { latitude: 42.85, longitude: -2.67 },
      ],
      distanceMeters: 70000,
    })),
  },
}));

import { consultaAlLargo, consultaPorIntereses, ItineraryGeneratorService, muestraMasCercana, type FaseGeneracion } from "./ItineraryGeneratorService";

const centro = { latitude: 40.4168, longitude: -3.7038 };

describe("consultaPorIntereses", () => {
  it("pide todos los intereses en una sola consulta, con un tope por interés", () => {
    const q = consultaPorIntereses(["cultura", "gastronomia"], centro, 2000);
    expect(q.match(/out center 40;/g)).toHaveLength(2);
    expect(q).toContain('["tourism"~"museum|gallery"]');
    expect(q).toContain('["amenity"~"restaurant|cafe|bar"]');
  });
});

describe("generate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("hace una sola petición a Overpass, clasifica por interés y avisa de cada fase", async () => {
    const llamadas: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        llamadas.push(url);
        if (url.includes("overpass")) {
          return new Response(
            JSON.stringify({
              elements: [
                { type: "node", lat: 40.41, lon: -3.69, tags: { name: "Museo del Prado", tourism: "museum", wikidata: "Q160112" } },
                { type: "node", lat: 40.41, lon: -3.70, tags: { name: "Sobrino de Botín", amenity: "restaurant", wikidata: "Q1" } },
                { type: "way", center: { lat: 40.41, lon: -3.69 }, tags: { name: "Museo del Prado", tourism: "museum", wikidata: "Q160112" } },
              ],
            }),
          );
        }
        return new Response(JSON.stringify({ entities: {} }));
      }),
    );
    const fases: FaseGeneracion[] = [];
    const { paradas } = await ItineraryGeneratorService.generate(
      { destino: "Madrid", dias: 1, intereses: ["cultura", "gastronomia"], ritmo: "normal", transporte: "pie" },
      (f) => fases.push(f),
    );
    expect(llamadas.filter((u) => u.includes("overpass"))).toHaveLength(1);
    expect(paradas.map((p) => [p.name, p.category]).sort()).toEqual([
      ["Museo del Prado", "cultura"],
      ["Sobrino de Botín", "gastronomia"],
    ]);
    expect(fases).toEqual(["lugar", "sitios", "orden"]);
  });

  it("explica el fallo si Overpass no responde, en vez de decir que no hay sitios", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 504 })));
    await expect(
      ItineraryGeneratorService.generate({ destino: "Madrid", dias: 1, intereses: ["cultura"], ritmo: "normal", transporte: "pie" }),
    ).rejects.toThrow(/saturado/);
  });
});

describe("rapidez", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const respuestaMadrid = () =>
    new Response(
      JSON.stringify({ elements: [{ type: "node", lat: 40.41, lon: -3.69, tags: { name: "Museo del Prado", tourism: "museum", wikidata: "Q160112" } }] }),
    );

  it("la segunda vez sale de la caché, sin esperar a Overpass ni a Wikidata", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.includes("overpass") ? respuestaMadrid() : new Response(JSON.stringify({ entities: { Q160112: { sitelinks: { a: 1, b: 1 } } } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const peticion = { destino: "Madrid", dias: 1, intereses: ["cultura"] as const, ritmo: "normal" as const, transporte: "pie" as const };
    await ItineraryGeneratorService.generate({ ...peticion, intereses: [...peticion.intereses] });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const { paradas } = await ItineraryGeneratorService.generate({ ...peticion, intereses: [...peticion.intereses], dias: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(paradas[0]).toMatchObject({ name: "Museo del Prado", relevancia: 2 });
  });

  it("si el servidor principal falla prueba con el de reserva", async () => {
    const servidores: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("overpass")) {
          servidores.push(url);
          return url.includes("overpass-api.de") ? new Response("", { status: 504 }) : respuestaMadrid();
        }
        return new Response(JSON.stringify({ entities: {} }));
      }),
    );
    const { paradas } = await ItineraryGeneratorService.generate({ destino: "Madrid", dias: 1, intereses: ["cultura"], ritmo: "normal", transporte: "pie" });
    expect(servidores).toHaveLength(2);
    expect(paradas.map((p) => p.name)).toEqual(["Museo del Prado"]);
  });

  it("de A a B pide todo el trayecto en una sola consulta", async () => {
    const overpass: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("overpass")) {
          overpass.push(String(init?.body));
          return new Response(
            JSON.stringify({ elements: [{ type: "node", lat: 43.0, lon: -2.8, tags: { name: "Castillo", historic: "castle", wikidata: "Q9" } }] }),
          );
        }
        return new Response(JSON.stringify({ entities: {} }));
      }),
    );
    const { paradas } = await ItineraryGeneratorService.generateEntre({ origen: "Bilbao", destino: "Vitoria", dias: 3, intereses: ["monumentos"], ritmo: "normal" });
    expect(overpass).toHaveLength(1);
    expect(decodeURIComponent(overpass[0]).match(/out center 30;/g)).toHaveLength(6);
    expect(paradas.map((p) => p.name)).toContain("Castillo");
  });

  it("consultaAlLargo pone un bloque por punto", () => {
    const q = consultaAlLargo(["playa"], [centro, centro, centro], 15000);
    expect(q.match(/out center 30;/g)).toHaveLength(3);
  });

  it("muestraMasCercana asigna el tramo del punto más próximo", () => {
    const muestras = [
      { punto: { latitude: 43, longitude: -3 }, progreso: 0.25 },
      { punto: { latitude: 42, longitude: -3 }, progreso: 0.75 },
    ];
    expect(muestraMasCercana(muestras, { latitude: 42.1, longitude: -3 })).toBe(0.75);
  });
});
