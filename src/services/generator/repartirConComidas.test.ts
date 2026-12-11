import { describe, expect, it } from "vitest";
import { repartirConComidas, type SugerenciaParada } from "./ItineraryGeneratorService";

const centro = { latitude: 43.26, longitude: -2.93 };
function sitio(name: string, category: SugerenciaParada["category"], dLat: number): SugerenciaParada {
  return { name, category, coordinates: { latitude: 43.26 + dLat, longitude: -2.93 }, dayIndex: 1, recommendedDurationMinutes: 60 };
}

describe("repartirConComidas", () => {
  it("no pone dos restaurantes seguidos: una comida a media jornada cada día", () => {
    const paradas = [
      sitio("R1", "gastronomia", 0.001),
      sitio("R2", "gastronomia", 0.0011),
      sitio("R3", "gastronomia", 0.0012),
      sitio("M1", "cultura", 0.01),
      sitio("M2", "cultura", 0.02),
      sitio("M3", "cultura", 0.03),
      sitio("M4", "cultura", 0.04),
      sitio("M5", "cultura", 0.05),
      sitio("M6", "cultura", 0.06),
    ];
    const salida = repartirConComidas(paradas, 3, 3, centro);
    for (let d = 1; d <= 3; d++) {
      const delDia = salida.filter((p) => p.dayIndex === d);
      expect(delDia.filter((p) => p.category === "gastronomia")).toHaveLength(1);
      expect(delDia[1].category).toBe("gastronomia");
    }
    for (let i = 1; i < salida.length; i++) {
      if (salida[i].dayIndex !== salida[i - 1].dayIndex) continue;
      expect(salida[i].category === "gastronomia" && salida[i - 1].category === "gastronomia").toBe(false);
    }
    expect(salida).toHaveLength(9);
  });

  it("sin comidas reparte como siempre, por cercanía y por días", () => {
    const paradas = [sitio("A", "cultura", 0.03), sitio("B", "cultura", 0.01), sitio("C", "cultura", 0.02)];
    const salida = repartirConComidas(paradas, 2, 2, centro);
    expect(salida.map((p) => [p.name, p.dayIndex])).toEqual([
      ["B", 1],
      ["C", 1],
      ["A", 2],
    ]);
  });
});
