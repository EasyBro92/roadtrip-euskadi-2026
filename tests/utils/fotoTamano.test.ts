import { describe, expect, it } from "vitest";
import { anchoEstandar, fotoDeAncho } from "../../src/utils/fotoTamano";

describe("fotoDeAncho", () => {
  it("pide el original de Wikimedia como miniatura de un ancho estándar", () => {
    const original = "https://upload.wikimedia.org/wikipedia/commons/5/5a/Elantxobe_vista.jpg?utm_source=commons.wikimedia.org";
    expect(fotoDeAncho(original, 80)).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Elantxobe_vista.jpg/120px-Elantxobe_vista.jpg");
  });

  it("achica una miniatura demasiado grande", () => {
    const grande = "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Castro.jpg/3840px-Castro.jpg";
    expect(fotoDeAncho(grande, 400)).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Castro.jpg/500px-Castro.jpg");
  });

  it("no agranda una miniatura que ya es pequeña", () => {
    const pequena = "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Dunas.jpg/500px-Dunas.jpg";
    expect(fotoDeAncho(pequena, 900)).toBe(pequena);
  });

  it("deja igual lo que no es de Wikimedia o no se sabe achicar", () => {
    expect(fotoDeAncho("data:image/jpeg;base64,xx", 100)).toBe("data:image/jpeg;base64,xx");
    expect(fotoDeAncho("https://ejemplo.com/foto.jpg", 100)).toBe("https://ejemplo.com/foto.jpg");
    expect(fotoDeAncho("https://upload.wikimedia.org/wikipedia/commons/a/ab/Plano.svg", 100)).toBe("https://upload.wikimedia.org/wikipedia/commons/a/ab/Plano.svg");
    expect(fotoDeAncho(undefined, 100)).toBeUndefined();
  });

  it("redondea al ancho estándar siguiente", () => {
    expect(anchoEstandar(121)).toBe(250);
    expect(anchoEstandar(500)).toBe(500);
    expect(anchoEstandar(5000)).toBe(1280);
  });
});
