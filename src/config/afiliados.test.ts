import { afterEach, describe, expect, it } from "vitest";
import { AFILIADOS, conAfiliado, hayAfiliados, tieneAfiliado } from "./afiliados";

const copia = structuredClone(AFILIADOS);
afterEach(() => Object.assign(AFILIADOS, structuredClone(copia)));

describe("conAfiliado", () => {
  it("sin nada configurado deja el enlace igual", () => {
    expect(conAfiliado("booking", "https://www.booking.com/x?ss=a")).toBe("https://www.booking.com/x?ss=a");
    expect(hayAfiliados()).toBe(false);
  });
  it("con id lo pone en su parámetro y marca de dónde viene", () => {
    AFILIADOS.booking = { id: "123" };
    const url = new URL(conAfiliado("booking", "https://www.booking.com/x?ss=a", "propuesta"));
    expect(url.searchParams.get("aid")).toBe("123");
    expect(url.searchParams.get("label")).toBe("easytravel-propuesta");
    expect(tieneAfiliado("booking")).toBe(true);
  });
  it("con plantilla envuelve el enlace codificado", () => {
    AFILIADOS.expedia = { plantilla: "https://tp.media/r?marker=1&u={url}" };
    expect(conAfiliado("expedia", "https://www.expedia.es/?a=1&b=2")).toBe(
      "https://tp.media/r?marker=1&u=https%3A%2F%2Fwww.expedia.es%2F%3Fa%3D1%26b%3D2",
    );
    expect(hayAfiliados(["expedia"])).toBe(true);
    expect(hayAfiliados(["googleVuelos"])).toBe(false);
  });
});
