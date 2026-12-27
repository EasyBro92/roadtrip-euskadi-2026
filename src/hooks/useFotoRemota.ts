import { useCallback, useState } from "react";
import { fotoDeAncho } from "../utils/fotoTamano";

/**
 * Lo que necesita una <img> de una foto de fuera: la dirección al tamaño
 * justo, un segundo intento con la original si la copia falla, y saber
 * cuándo ha llegado para que aparezca con un fundido y no a trozos.
 *
 * `src` queda en undefined cuando no hay foto o no ha cargado ninguna de
 * las dos: entonces se pinta lo que haya debajo (el icono, el degradado).
 */
export function useFotoRemota(url: string | undefined, anchoCss: number) {
  const ajustada = fotoDeAncho(url, anchoCss);
  // Qué direcciones han fallado ya, para no volver a pedirlas en este pintado.
  const [fallidas, setFallidas] = useState<string[]>([]);
  const [cargada, setCargada] = useState<string | undefined>(undefined);

  let src: string | undefined;
  if (ajustada && !fallidas.includes(ajustada)) src = ajustada;
  else if (url && !fallidas.includes(url)) src = url;

  const onError = useCallback(() => {
    if (src) setFallidas((f) => [...f, src]);
  }, [src]);
  const onLoad = useCallback(() => setCargada(src), [src]);
  // Si ya estaba en la caché del navegador puede haber cargado antes de
  // que React escuchara: se mira al montar.
  const ref = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) setCargada(src);
    },
    [src],
  );

  return { src, onError, onLoad, ref, cargada: Boolean(src) && cargada === src };
}
