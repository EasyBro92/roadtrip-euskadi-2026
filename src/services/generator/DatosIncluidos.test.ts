import { afterEach, describe, expect, it, vi } from "vitest";
import { DatosIncluidos, normalizarNombre, teselasDelCirculo } from "./DatosIncluidos";

const indice = { generado: "2026-12-07T04:00:00Z", teselas: { "43_-3": { n: 3, h: "abc" }, "43_-2": { n: 0, h: "vacio" } } };
const tesela = {
  v: 1,
  t: "43_-3",
  s: [
    ["Q1", "Museo Guggenheim Bilbao", 43.26867, -2.93398, "c", 120, "a/ab/Guggenheim.jpg/640px-Guggenheim.jpg"],
    ["Q2", "Castillo lejano", 43.9, -3.9, "m", 5],
    ["Q3", "Faro", 43.2601, -2.9301, "o", 4, "~c/c1/Faro.jpg/500px-Faro.jpg"],
  ],
};

function servir(rutas: Record<string, unknown>) {
  const pedidas: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      pedidas.push(url);
      const clave = Object.keys(rutas).find((r) => url.includes(r));
      return clave ? new Response(JSON.stringify(rutas[clave])) : new Response("", { status: 404 });
    }),
  );
  return pedidas;
}

describe("DatosIncluidos", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    DatosIncluidos._olvidar();
  });

  it("normaliza los nombres igual que el script: sin tildes ni mayúsculas", () => {
    expect(normalizarNombre("  San  Sebastián ")).toBe("san sebastian");
    expect(normalizarNombre("A Coruña")).toBe("a coruna");
  });

  it("calcula los cuadrados que toca un círculo", () => {
    expect(teselasDelCirculo({ latitude: 43.26, longitude: -2.93 }, 2000)).toEqual(["43_-3"]);
    // Vitoria está a 0,15° del borde: con 20 km entra el cuadrado de al lado.
    expect(teselasDelCirculo({ latitude: 42.85, longitude: -2.67 }, 20000).sort()).toEqual(["42_-3", "43_-3"]);
  });

  it("encuentra un pueblo descargando sólo el fichero de su letra", async () => {
    const pedidas = servir({ "lugares/b.json": { bilbao: [43.2627, -2.9253] } });
    expect(await DatosIncluidos.buscarLugar("Bilbao")).toEqual({ latitude: 43.2627, longitude: -2.9253 });
    expect(await DatosIncluidos.buscarLugar("BILBAO ")).not.toBeNull();
    expect(await DatosIncluidos.buscarLugar("Bilbao, Chile")).toBeNull();
    expect(pedidas).toHaveLength(1);
  });

  it("da los sitios del radio, con su foto completa, y descarga cada cuadrado una vez", async () => {
    const pedidas = servir({ "destinos/indice.json": indice, "destinos/43_-3.json": tesela });
    const sitios = await DatosIncluidos.sitiosCerca([{ latitude: 43.26, longitude: -2.93 }], 2000);
    expect(sitios).toEqual([
      {
        wikidataId: "Q1",
        nombre: "Museo Guggenheim Bilbao",
        coordinates: { latitude: 43.26867, longitude: -2.93398 },
        letras: "c",
        relevancia: 120,
        foto: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Guggenheim.jpg/640px-Guggenheim.jpg",
      },
      {
        wikidataId: "Q3",
        nombre: "Faro",
        coordinates: { latitude: 43.2601, longitude: -2.9301 },
        letras: "o",
        relevancia: 4,
        foto: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Faro.jpg/500px-Faro.jpg",
      },
    ]);
    await DatosIncluidos.sitiosCerca([{ latitude: 43.27, longitude: -2.94 }], 2000);
    expect(pedidas.filter((p) => p.includes("43_-3.json"))).toHaveLength(1);
    // La huella va en la dirección para no servir la semana pasada desde la caché.
    expect(pedidas.find((p) => p.includes("43_-3.json"))).toContain("?h=abc");
  });

  it("un cuadrado vacío (mar) no se descarga", async () => {
    const pedidas = servir({ "destinos/indice.json": indice });
    expect(await DatosIncluidos.sitiosCerca([{ latitude: 43.5, longitude: -1.5 }], 1000)).toEqual([]);
    expect(pedidas.some((p) => p.includes("43_-2.json"))).toBe(false);
  });

  it("devuelve null si la zona no está preparada, para que se pregunte a internet", async () => {
    servir({ "destinos/indice.json": indice });
    expect(await DatosIncluidos.sitiosCerca([{ latitude: 40.41, longitude: -3.7 }], 2000)).toBeNull();
  });

  it("devuelve null si no hay índice, y lo vuelve a intentar la próxima vez", async () => {
    servir({});
    expect(await DatosIncluidos.sitiosCerca([{ latitude: 43.26, longitude: -2.93 }], 2000)).toBeNull();
    servir({ "destinos/indice.json": indice, "destinos/43_-3.json": tesela });
    expect(await DatosIncluidos.sitiosCerca([{ latitude: 43.26, longitude: -2.93 }], 2000)).toHaveLength(2);
  });
});
