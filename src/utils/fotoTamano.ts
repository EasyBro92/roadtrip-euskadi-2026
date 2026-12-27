/**
 * La foto de un sitio al tamaño al que se va a ver.
 *
 * Muchas fotos de los datos de la app apuntaban al original de Wikimedia
 * (fotos de cámara de 4.000 px y varios megas) o a copias de 3.840 px, y se
 * pintaban en miniaturas de 48 px o en tarjetas de media pantalla. En el
 * móvil cada una tardaba segundos en llegar y muchas se quedaban a medias.
 *
 * Wikimedia sirve cualquier foto de Commons a otros anchos cambiando la
 * dirección; aquí se pide el ancho que se va a ver (contando la densidad de
 * la pantalla, hasta 2x) redondeado a uno de los anchos que Wikimedia ya
 * tiene hechos, que son los que sirve al momento y no limita.
 *
 * Nunca se pide más grande de lo que ya era: una copia mayor que el original
 * no existe. Y si la copia fallara, `fotoOriginal` da la dirección de
 * siempre para volver a intentarlo.
 */

/** Anchos que Wikimedia tiene preparados (mediawiki.org/wiki/Common_thumbnail_sizes). */
const ANCHOS = [120, 250, 330, 500, 960, 1280] as const;

const MINIATURA = /^(https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/[^/]+\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+\/)(\d+)px-([^/]+)$/;
const ORIGINAL = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/([^/]+)\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|webp|gif))$/i;

function densidad(): number {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  return Math.min(Math.max(dpr, 1), 2);
}

/** El ancho estándar más pequeño que cubre `pixeles`. */
export function anchoEstandar(pixeles: number): number {
  return ANCHOS.find((a) => a >= pixeles) ?? ANCHOS[ANCHOS.length - 1];
}

/**
 * `url` pedida al ancho en el que se va a ver (`anchoCss`, en píxeles CSS).
 * Lo que no es de Wikimedia (tus fotos, otras webs) se devuelve tal cual.
 */
export function fotoDeAncho(url: string | undefined, anchoCss: number): string | undefined {
  if (!url || !url.startsWith("https://")) return url;
  const limpia = url.split("?")[0];
  const ancho = anchoEstandar(anchoCss * densidad());

  const miniatura = MINIATURA.exec(limpia);
  if (miniatura) {
    const [, base, actual, nombre] = miniatura;
    return Number(actual) > ancho ? `${base}${ancho}px-${nombre}` : limpia;
  }

  const original = ORIGINAL.exec(limpia);
  if (original) {
    const [, wiki, a, ab, nombre] = original;
    return `https://upload.wikimedia.org/wikipedia/${wiki}/thumb/${a}/${ab}/${nombre}/${ancho}px-${nombre}`;
  }
  return url;
}
