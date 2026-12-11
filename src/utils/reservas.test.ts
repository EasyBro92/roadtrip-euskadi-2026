import { describe, expect, it } from "vitest";
import { urlBooking, urlVuelos } from "./reservas";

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
