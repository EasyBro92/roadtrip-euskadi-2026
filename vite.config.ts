import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages sirve desde /<repo>/, no desde la raíz; Netlify/Vercel usan "/".
  base: process.env.VITE_BASE_PATH || "/",
  // Fecha de la compilación, para el pie de Configuración: "¿tengo la última?"
  // se responde mirando el día, que dice más que un 0.0.0 que nunca cambia.
  define: { __APP_VERSION__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      /*
       * "autoUpdate", no "prompt".
       *
       * Con "prompt" el Service Worker nuevo se queda esperando indefinidamente
       * a que la app muestre un diálogo de "hay una actualización" — y no
       * había ninguno. Resultado: el móvil seguía sirviendo para siempre la
       * versión cacheada la primera vez, así que ninguna corrección llegaba
       * nunca al teléfono aunque en el PC (sin SW, servidor de desarrollo)
       * todo funcionase. Con autoUpdate + skipWaiting/clientsClaim, la
       * versión nueva sustituye a la vieja al recargar.
       */
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/*.svg"],
      manifest: {
        name: "Easy Travel",
        short_name: "Easy Travel",
        description: "Planificador de viajes por carretera: mapa, itinerario, diario, copiloto y gastos, también sin conexión.",
        theme_color: "#0c3866",
        background_color: "#FAFAF7",
        display: "standalone",
        orientation: "portrait-primary",
        /*
         * Rutas relativas a propósito: en GitHub Pages la app vive en
         * /<repo>/, así que un "/" absoluto apuntaría a la raíz del dominio
         * y tanto el icono como el ámbito de la PWA fallarían.
         */
        start_url: ".",
        scope: ".",
        lang: "es",
        icons: [
          { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icons/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
        /*
         * Lo que sale al mantener pulsado el icono de la app en Android.
         *
         * Apuntar un gasto es lo que más veces al día se hace y estaba a tres
         * toques desde el escritorio: abrir, esperar al mapa, ir a Gastos.
         * Las rutas van relativas como start_url, por lo mismo: la app vive
         * en /<repo>/ en GitHub Pages.
         */
        shortcuts: [
          { name: "Apuntar un gasto", short_name: "Gasto", url: "gastos", icons: [{ src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" }] },
          { name: "El mapa de hoy", short_name: "Mapa", url: "mapa", icons: [{ src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" }] },
          { name: "Itinerario", short_name: "Itinerario", url: "itinerario", icons: [{ src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" }] },
        ],
      },
      workbox: {
        // Estrategia de caché del app shell (JS/CSS/HTML propios).
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        // El SW nuevo toma el control inmediatamente en vez de quedarse en
        // espera, y limpia las cachés de versiones anteriores.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Teselas de mapa: CacheFirst con expiración, dentro del límite offline configurable.
            urlPattern: /^https:\/\/(tile\.openstreetmap\.org|.*\.basemaps\.cartocdn\.com|tile\.opentopomap\.org|.*\.tile-cyclosm\.openstreetmap\.fr|server\.arcgisonline\.com)\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "map-tiles-cache",
              expiration: { maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            /*
             * Las fotos de los sitios (Wikimedia Commons).
             *
             * No se guardaban: cada vez que se abría el itinerario se volvían
             * a pedir las mismas cuarenta imágenes, y sin cobertura todas las
             * tarjetas se quedaban con el icono de la categoría. Una foto de
             * un sitio no cambia, así que se sirve la guardada sin preguntar.
             *
             * Se piden con CORS aunque la <img> no lo pida. Wikimedia lo
             * permite, y así la copia guardada vale tanto para pintar la foto
             * como para leer sus píxeles (el tinte de la portada, que sí la
             * pide con CORS y no aceptaría una respuesta opaca). De paso el
             * navegador cuenta su tamaño real y no los megas que le supone a
             * cada respuesta opaca.
             */
            urlPattern: /^https:\/\/upload\.wikimedia\.org\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "fotos-lugares",
              fetchOptions: { mode: "cors", credentials: "omit" },
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            /*
             * Los sitios preparados para "Proponme un viaje" (public/datos/).
             *
             * No van en la precarga: son varios megas y cada uno sólo necesita
             * los de su zona. Se guardan al usarlos, y así lo que ya buscaste
             * vale sin conexión. Los cuadrados llevan su huella en la
             * dirección, de modo que la versión de la semana siguiente es otra
             * dirección y no hace falta preguntar si han cambiado.
             */
            urlPattern: /\/datos\/(destinos\/\d|lugares\/).*\.json/,
            handler: "CacheFirst",
            options: {
              cacheName: "datos-destinos",
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // El índice dice qué hay y de qué semana: se mira primero en la red.
            urlPattern: /\/datos\/destinos\/indice\.json/,
            handler: "NetworkFirst",
            options: { cacheName: "datos-indice", networkTimeoutSeconds: 3, expiration: { maxEntries: 2 } },
          },
          {
            /*
             * Las miniaturas que Commons sirve ahora desde thumb.wikimedia.org
             * (las fotos de los sitios que trae la app). Sin forzar CORS, que
             * no está comprobado en ese dominio: si no lo diera, la foto
             * dejaría de verse. Se guarda la respuesta tal cual.
             */
            urlPattern: /^https:\/\/thumb\.wikimedia\.org\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "fotos-lugares-thumb",
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/router\.project-osrm\.org\/.*/,
            handler: "NetworkFirst",
            options: { cacheName: "routing-cache", expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 } },
          },
          {
            urlPattern: /^https:\/\/nominatim\.openstreetmap\.org\/.*/,
            handler: "NetworkFirst",
            options: { cacheName: "geocoding-cache", expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    css: false,
    // e2e/ contiene specs de Playwright, no de Vitest.
    exclude: ["node_modules/**", "e2e/**"],
  },
});
