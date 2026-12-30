/**
 * Programas de afiliado: lo que hace que cada reserva hecha desde la app deje
 * comisión.
 *
 * Nada de esto es secreto (los identificadores viajan en el propio enlace),
 * así que vive aquí y no en variables de entorno. Mientras un hueco esté
 * vacío, el enlace sale tal cual, sin comisión, y la app funciona igual.
 *
 * Dos formas de rellenarlo, según el programa en el que te des de alta:
 *
 * 1. `id`: el identificador que el propio programa pide en la dirección.
 *    - Booking (Affiliate Partner Programme): el `aid` numérico.
 *    - Skyscanner (vía Impact u otro): el `associateid`.
 *
 * 2. `plantilla`: para las redes que envuelven el enlace (Travelpayouts,
 *    Awin, CJ…). Pega el enlace de seguimiento que te dan con `{url}` donde
 *    va la dirección de destino, que se añade ya codificada. Por ejemplo:
 *      "https://tp.media/r?marker=123456&p=4114&u={url}"
 *      "https://www.awin1.com/cread.php?awinmid=6776&awinaffid=123456&ued={url}"
 *    Si hay plantilla, manda sobre el `id`.
 *
 * Al rellenar cualquiera, la app avisa sola de que son enlaces de afiliado
 * (en España es obligatorio decirlo: Ley 34/2002 y la de publicidad).
 */
export type Proveedor = "booking" | "expedia" | "skyscanner" | "googleVuelos" | "googleHoteles";

interface Programa {
  id?: string;
  plantilla?: string;
}

export const AFILIADOS: Record<Proveedor, Programa> = {
  booking: { id: "", plantilla: "" },
  expedia: { plantilla: "" },
  skyscanner: { id: "", plantilla: "" },
  // Google no tiene programa de afiliados: se ofrece para comparar, sin comisión.
  googleVuelos: {},
  googleHoteles: {},
};

/** El parámetro en el que cada web espera su `id`. */
const PARAMETRO_ID: Partial<Record<Proveedor, string>> = {
  booking: "aid",
  skyscanner: "associateid",
};

/** ¿Deja comisión este proveedor tal y como está configurada la app? */
export function tieneAfiliado(proveedor: Proveedor): boolean {
  const p = AFILIADOS[proveedor];
  return Boolean(p.plantilla?.includes("{url}") || (p.id && PARAMETRO_ID[proveedor]));
}

/** ¿Hay algún programa activo? Para enseñar el aviso legal solo cuando toca. */
export function hayAfiliados(proveedores: Proveedor[] = Object.keys(AFILIADOS) as Proveedor[]): boolean {
  return proveedores.some(tieneAfiliado);
}

/**
 * La dirección final, con la comisión puesta si el proveedor tiene programa.
 * `origen` dice desde qué pantalla se pulsó, para saber qué funciona (va en
 * `label` en Booking, que lo enseña en sus informes).
 */
export function conAfiliado(proveedor: Proveedor, url: string, origen?: string): string {
  const p = AFILIADOS[proveedor];
  if (p.plantilla?.includes("{url}")) return p.plantilla.replace("{url}", encodeURIComponent(url));
  const parametro = PARAMETRO_ID[proveedor];
  if (!p.id || !parametro) return url;
  const destino = new URL(url);
  destino.searchParams.set(parametro, p.id);
  if (proveedor === "booking" && origen) destino.searchParams.set("label", `easytravel-${origen}`);
  return destino.toString();
}
