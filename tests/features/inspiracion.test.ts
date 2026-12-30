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
