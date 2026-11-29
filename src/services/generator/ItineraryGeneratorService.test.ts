import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../geocoding/GeocodingService", () => ({
  GeocodingService: { search: vi.fn(async () => [{ coordinates: { latitude: 40.4168, longitude: -3.7038 } }]) },
}));

import { consultaPorIntereses, ItineraryGeneratorService, type FaseGeneracion } from "./ItineraryGeneratorService";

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
  afterEach(() => vi.unstubAllGlobals());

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
