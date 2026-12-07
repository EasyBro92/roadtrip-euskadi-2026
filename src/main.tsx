import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// La fuente va dentro de la app: pedida a Google Fonts no quedaba en caché y
// sin conexión la app cambiaba de letra. Es una sola fuente variable (todas
// las gruesas en un fichero de 28 kB): Plus Jakarta Sans, redonda y clara
// como la de las apps de reservas, pero no la misma.
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource-variable/overpass/wght.css";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/fredoka/wght.css";
import "@fontsource-variable/nunito/wght.css";
import "./styles/global.css";
import "./styles/estilos.css";

// Vista previa de las direcciones visuales: ?estilo=norte|carretera|cuaderno|verano
// (se recuerda en este navegador; ?estilo=actual vuelve al de siempre).
try {
  const pedido = new URLSearchParams(location.search).get("estilo");
  if (pedido) localStorage.setItem("estilo-preview", pedido);
  const estilo = localStorage.getItem("estilo-preview");
  if (estilo && estilo !== "actual") document.documentElement.setAttribute("data-estilo", estilo);
} catch {
  // Sin almacenamiento no hay vista previa: se queda el estilo de siempre.
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
