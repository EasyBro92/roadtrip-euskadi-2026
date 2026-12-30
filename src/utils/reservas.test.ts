import { describe, expect, it } from "vitest";
import { urlBooking, urlSkyscanner, urlVuelos } from "./reservas";

describe("urlVuelos", () => {
  it("busca ida y vuelta con origen, destino y fechas", () => {
    const url = new URL(urlVuelos("Madrid", "Bilbao", "2027-06-10", "2027-06-14"));
    expect(url.host).toBe("www.google.com");
    expect(url.searchParams.get("q")).toBe("Flights to Bilbao from Madrid on 2027-06-10 through 2027-06-14");
    expect(url.searchParams.get("hl")).toBe("es");
  });
  it("sin vuelta es sólo ida, y sin origen deja elegirlo a Google", () => {
    expect(new URL(urlVuelos("  ", "Lisboa", "2027-06-10")).searchParams.get("q")).toBe("Flights to Lisboa on 2027-06-10 one way");
  });
});

describe("urlBooking", () => {
  it("lleva ciudad, fechas y viajeros", () => {
    const url = new URL(urlBooking("Girona", "2027-06-10", "2027-06-12", 3));
    expect(url.searchParams.get("ss")).toBe("Girona");
    expect(url.searchParams.get("checkin")).toBe("2027-06-10");
    expect(url.searchParams.get("checkout")).toBe("2027-06-12");
    expect(url.searchParams.get("group_adults")).toBe("3");
  });
});

describe("urlBooking por presupuesto", () => {
  it("acota por estrellas y, si es ajustado, ordena por precio", () => {
    const barato = new URL(urlBooking("Bilbao", "2027-06-10", "2027-06-12", 2, "ajustado"));
    expect(barato.searchParams.get("nflt")).toBe("class=1;class=2");
    expect(barato.searchParams.get("order")).toBe("price");
    const lujo = new URL(urlBooking("Bilbao", "2027-06-10", "2027-06-12", 2, "capricho"));
    expect(lujo.searchParams.get("nflt")).toBe("class=4;class=5");
    expect(lujo.searchParams.get("order")).toBeNull();
  });
  it("sin afiliado configurado no añade aid", () => {
    expect(new URL(urlBooking("Bilbao", "2027-06-10", "2027-06-12")).searchParams.get("aid")).toBeNull();
  });
});

describe("urlSkyscanner", () => {
  it("con códigos conocidos abre la búsqueda hecha", () => {
    expect(urlSkyscanner("Madrid", "Lisboa, Portugal", "2027-06-10", "2027-06-14", 2)).toBe(
      "https://www.skyscanner.es/transport/flights/mad/lis/270610/270614/?adultsv2=2&cabinclass=economy&rtn=1",
    );
  });
  it("entiende tildes y es sólo ida sin vuelta", () => {
    expect(urlSkyscanner("Málaga", "París", "2027-06-10", undefined)).toContain("/agp/pari/270610/?");
  });
  it("sin código para alguna ciudad no se ofrece", () => {
    expect(urlSkyscanner("Madrid", "Villarcayo", "2027-06-10", undefined)).toBeNull();
    expect(urlSkyscanner("", "Bilbao", "2027-06-10", undefined)).toBeNull();
  });
});
