import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// La fuente va dentro de la app: pedida a Google Fonts no quedaba en caché y
// sin conexión la app cambiaba de letra. Es una sola fuente variable (todas
// las gruesas en un fichero de 28 kB): Plus Jakarta Sans, redonda y clara
// como la de las apps de reservas, pero no la misma.
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./styles/global.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
