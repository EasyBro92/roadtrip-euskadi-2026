import { describe, expect, it } from "vitest";
import { consultaAlojamientos, leerAlojamiento, limpiarWeb } from "./AlojamientosService";

const centro = { latitude: 43.263, longitude: -2.935 };

describe("limpiarWeb", () => {
  it("completa las webs sin esquema", () => {
    expect(limpiarWeb("www.hotel.com")).toBe("https://www.hotel.com");
  });
  it("se queda con la primera de varias", () => {
    expect(limpiarWeb("https://a.es; https://b.es")).toBe("https://a.es");
  });
  it("descarta lo que no es una web", () => {
    expect(limpiarWeb("javascript:alert(1)")).toBeUndefined();
    expect(limpiarWeb("mailto:x@y.es")).toBeUndefined();
    expect(limpiarWeb("")).toBeUndefined();
  });
});

describe("leerAlojamiento", () => {
  it("lee un hotel dibujado como edificio", () => {
    const a = leerAlojamiento(
      { type: "way", id: 7, center: { lat: 43.264, lon: -2.936 }, tags: { tourism: "hotel", name: "Hotel Ría", stars: "3", website: "hotelria.es" } },
      centro,
    );
    expect(a).toMatchObject({ id: "way/7", nombre: "Hotel Ría", tipo: "hotel", estrellas: 3, web: "https://hotelria.es" });
    expect(a!.distanciaMetros).toBeGreaterThan(0);
  });
  it("reconoce casas rurales y campings", () => {
    expect(leerAlojamiento({ type: "node", id: 1, lat: 43, lon: -2, tags: { tourism: "guest_house", guest_house: "farmstay", name: "Agroturismo" } }, centro)!.tipo).toBe("casa-rural");
    expect(leerAlojamiento({ type: "node", id: 2, lat: 43, lon: -2, tags: { tourism: "camp_site", name: "Camping" } }, centro)!.tipo).toBe("camping");
  });
  it("ignora lo que no tiene nombre, sitio o no es alojamiento", () => {
    expect(leerAlojamiento({ type: "node", id: 3, lat: 43, lon: -2, tags: { tourism: "hotel" } }, centro)).toBeNull();
    expect(leerAlojamiento({ type: "node", id: 4, tags: { tourism: "hotel", name: "X" } }, centro)).toBeNull();
    expect(leerAlojamiento({ type: "node", id: 5, lat: 43, lon: -2, tags: { tourism: "museum", name: "X" } }, centro)).toBeNull();
  });
  it("no se inventa estrellas", () => {
    expect(leerAlojamiento({ type: "node", id: 6, lat: 43, lon: -2, tags: { tourism: "hotel", name: "X", stars: "3S" } }, centro)!.estrellas).toBe(3);
    expect(leerAlojamiento({ type: "node", id: 6, lat: 43, lon: -2, tags: { tourism: "hotel", name: "X", stars: "muchas" } }, centro)!.estrellas).toBeUndefined();
  });
});

describe("consultaAlojamientos", () => {
  it("pide nodos, edificios y relaciones con nombre", () => {
    const q = consultaAlojamientos(centro, 3000);
    expect(q).toContain('nwr["tourism"~"^(hotel|');
    expect(q).toContain('["name"](around:3000,43.263,-2.935)');
    expect(q).toContain("out center tags");
  });
});
