import { describe, expect, it } from "vitest";
import { DESTINOS_INSPIRACION, sugerirDestinos } from "../../src/data/inspiracion";

describe("sugerirDestinos", () => {
  it("playa en España en julio propone sitios de playa españoles", () => {
    const top = sugerirDestinos({ ganas: ["playa"], alcance: "espana", mes: 7, dias: 5 }).slice(0, 4);
    for (const s of top) {
      expect(s.destino.alcance).toBe("espana");
      expect(s.destino.ganas).toContain("playa");
      expect(s.destino.meses).toContain(7);
    }
    expect(top[0].motivos).toContain("Buena época en julio");
  });
  it("en enero prefiere playa con buen tiempo (Canarias, Málaga)", () => {
    const top = sugerirDestinos({ ganas: ["playa"], alcance: "espana", mes: 1, dias: 4 }).slice(0, 3).map((s) => s.destino.nombre);
    expect(top).toEqual(expect.arrayContaining(["Puerto de la Cruz", "Las Palmas de Gran Canaria", "Málaga"]));
  });
  it("lejos en tres días se penaliza frente a una semana", () => {
    const corto = sugerirDestinos({ ganas: ["ciudad"], alcance: "igual", mes: 4, dias: 3 }).slice(0, 4);
    expect(corto.every((s) => s.destino.alcance !== "lejos")).toBe(true);
    const largo = sugerirDestinos({ ganas: ["ciudad"], alcance: "lejos", mes: 4, dias: 10 })[0];
    expect(largo.destino.alcance).toBe("lejos");
  });
  it("los destinos de la lista no se repiten", () => {
    const nombres = DESTINOS_INSPIRACION.map((d) => d.nombre);
    expect(new Set(nombres).size).toBe(nombres.length);
  });
});

describe("sugerirDestinos: solo lo que encaja", () => {
  it("no propone otro continente para un viaje de menos de 5 días", () => {
    const r = sugerirDestinos({ ganas: ["ciudad", "fiesta"], alcance: "lejos", mes: 5, dias: 2 });
    expect(r).toHaveLength(0);
  });

  it("no propone playas fuera de temporada a quien solo quiere playa", () => {
    const r = sugerirDestinos({ ganas: ["playa"], alcance: "igual", mes: 1, dias: 4 });
    expect(r.length).toBeGreaterThan(0);
    for (const s of r) expect(s.destino.meses).toContain(1);
  });

  it("respeta la distancia elegida y lo que apetece", () => {
    const r = sugerirDestinos({ ganas: ["montana"], alcance: "espana", mes: 7, dias: 4 });
    for (const s of r) {
      expect(s.destino.alcance).toBe("espana");
      expect(s.destino.ganas).toContain("montana");
    }
  });

  it("todos los destinos tienen foto fija", async () => {
    const { FOTOS_DESTINOS } = await import("../../src/data/fotosDestinos");
    const { DESTINOS_INSPIRACION } = await import("../../src/data/inspiracion");
    for (const d of DESTINOS_INSPIRACION) expect(FOTOS_DESTINOS[d.nombre], d.nombre).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\//);
  });
});
