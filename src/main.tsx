import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// Las fuentes van dentro de la app: pedidas a Google Fonts no quedaban en
// caché y sin conexión la app cambiaba de letra. Dos fuentes variables:
// Nunito para el texto y Fredoka para los títulos (ver theme.css).
import "@fontsource-variable/nunito/wght.css";
import "@fontsource-variable/fredoka/wght.css";
import "./styles/global.css";
import "./styles/estilos.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
