import type { ImgHTMLAttributes } from "react";
import { useFotoRemota } from "../hooks/useFotoRemota";
import { fondoSinFoto } from "../utils/portadaViaje";

/**
 * Una imagen que, si no carga, deja un fondo liso en lugar del icono de
 * imagen rota del navegador.
 *
 * Las fotos de lugares vienen de Wikimedia: en carretera sin cobertura, o si
 * su servidor falla, el navegador pintaba un recuadro roto con el borde gris,
 * justo en las portadas que más se ven (Diario, Más, Álbum).
 */
export function Foto({
  src: url,
  className = "",
  alt = "",
  ancho = 500,
  ...resto
}: ImgHTMLAttributes<HTMLImageElement> & {
  /** Ancho al que se ve, en píxeles CSS: se pide la foto a ese tamaño. */
  ancho?: number;
}) {
  const { src, onError, onLoad, ref, cargada } = useFotoRemota(url, ancho);
  const fondo = className;
  // Sin foto, un fondo de color propio del sitio, no un gris igual para todos.
  const estiloFondo = { backgroundImage: fondoSinFoto(alt || url || ""), ...resto.style };

  if (!src) {
    return <div role={alt ? "img" : undefined} aria-label={alt || undefined} className={fondo} style={estiloFondo} />;
  }
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      decoding="async"
      className={`foto-aparece ${fondo}`}
      data-cargada={cargada || undefined}
      onError={onError}
      onLoad={onLoad}
      {...resto}
      style={estiloFondo}
    />
  );
}
