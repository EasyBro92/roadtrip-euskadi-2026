import type { Interes } from "../services/generator/ItineraryGeneratorService";
import type { Coordinates } from "../types";

/**
 * Destinos para cuando no sabes a dónde ir.
 *
 * "Propónme un plan" empezaba preguntando el destino, y quien no lo tenía
 * claro se quedaba ahí. Ahora puede contestar qué le apetece, cómo de lejos,
 * cuándo y con quién, y la app le propone los sitios de esta lista que mejor
 * encajan. Al elegir uno, la propuesta sigue igual que si lo hubiera escrito.
 *
 * `nombre` es lo que se busca en el mapa: tiene que ser una ciudad o pueblo
 * que el buscador encuentre (no "Costa Brava", sí "Cadaqués").
 * `meses` son los mejores meses para ir (1 = enero).
 */
export type Gana = "playa" | "montana" | "ciudad" | "naturaleza" | "gastronomia" | "fiesta" | "cultura";
export type Alcance = "espana" | "europa" | "lejos";

export interface DestinoInspiracion {
  nombre: string;
  zona: string;
  coordinates: Coordinates;
  ganas: Gana[];
  alcance: Alcance;
  meses: number[];
  frase: string;
}

const TODO_EL_ANO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const VERANO = [6, 7, 8, 9];
const PRIMAVERA_OTONO = [3, 4, 5, 6, 9, 10, 11];
const SIN_INVIERNO = [4, 5, 6, 7, 8, 9, 10];

function d(nombre: string, zona: string, lat: number, lng: number, ganas: Gana[], alcance: Alcance, meses: number[], frase: string): DestinoInspiracion {
  return { nombre, zona, coordinates: { latitude: lat, longitude: lng }, ganas, alcance, meses, frase };
}

export const DESTINOS_INSPIRACION: DestinoInspiracion[] = [
  // España
  d("San Sebastián", "Gipuzkoa", 43.3183, -1.9812, ["playa", "gastronomia", "ciudad"], "espana", SIN_INVIERNO, "La Concha, pintxos y la mejor cocina del mundo por metro cuadrado."),
  d("Bilbao", "Bizkaia", 43.263, -2.935, ["ciudad", "gastronomia", "cultura"], "espana", TODO_EL_ANO, "El Guggenheim, el Casco Viejo y la ría, con la costa a media hora."),
  d("Santander", "Cantabria", 43.4623, -3.81, ["playa", "ciudad", "naturaleza"], "espana", VERANO, "Playas en plena ciudad y la costa cántabra a un paso."),
  d("Cangas de Onís", "Picos de Europa, Asturias", 43.351, -5.129, ["montana", "naturaleza", "gastronomia"], "espana", SIN_INVIERNO, "Lagos de Covadonga, rutas de montaña y sidra."),
  d("Llanes", "Asturias", 43.42, -4.755, ["playa", "naturaleza"], "espana", VERANO, "Calas escondidas, bufones y montaña detrás."),
  d("Santiago de Compostela", "Galicia", 42.8782, -8.5448, ["cultura", "gastronomia"], "espana", SIN_INVIERNO, "La catedral, el casco histórico y marisco a buen precio."),
  d("Pontevedra", "Rías Baixas, Galicia", 42.431, -8.6444, ["playa", "gastronomia", "naturaleza"], "espana", VERANO, "Rías, islas Cíes cerca, albariño y pulpo."),
  d("Madrid", "Comunidad de Madrid", 40.4168, -3.7038, ["ciudad", "cultura", "fiesta", "gastronomia"], "espana", PRIMAVERA_OTONO, "Museos de primera, tapas y noches largas."),
  d("Barcelona", "Cataluña", 41.3874, 2.1686, ["ciudad", "playa", "cultura", "fiesta"], "espana", PRIMAVERA_OTONO, "Gaudí, el Born y la playa sin salir de la ciudad."),
  d("Valencia", "Comunidad Valenciana", 39.4699, -0.3763, ["ciudad", "playa", "gastronomia"], "espana", TODO_EL_ANO, "Paella en la Albufera, la Ciudad de las Artes y playa."),
  d("Sevilla", "Andalucía", 37.3891, -5.9845, ["ciudad", "cultura", "fiesta"], "espana", [2, 3, 4, 5, 10, 11, 12], "Alcázar, Triana y tapeo; mejor sin el calor de verano."),
  d("Granada", "Andalucía", 37.1773, -3.5986, ["cultura", "montana", "gastronomia"], "espana", [3, 4, 5, 6, 9, 10, 11, 12, 1, 2], "La Alhambra, tapas gratis y Sierra Nevada al lado."),
  d("Córdoba", "Andalucía", 37.8882, -4.7794, ["cultura"], "espana", [3, 4, 5, 10, 11], "La Mezquita y los patios en flor en mayo."),
  d("Cádiz", "Andalucía", 36.5271, -6.2886, ["playa", "gastronomia", "fiesta"], "espana", [5, 6, 7, 8, 9, 10], "La ciudad más antigua de Occidente, playa y pescaíto."),
  d("Málaga", "Andalucía", 36.7213, -4.4214, ["playa", "ciudad", "cultura"], "espana", TODO_EL_ANO, "Picasso, el Pompidou, espetos y sol casi todo el año."),
  d("Palma", "Mallorca", 39.5696, 2.6502, ["playa", "ciudad", "naturaleza"], "espana", [5, 6, 7, 8, 9, 10], "Calas turquesa, la Serra de Tramuntana y la catedral."),
  d("Ibiza", "Baleares", 38.9067, 1.4206, ["playa", "fiesta"], "espana", [6, 7, 8, 9], "Calas, atardeceres y la mejor fiesta del Mediterráneo."),
  d("Ciutadella", "Menorca", 40.0012, 3.8399, ["playa", "naturaleza"], "espana", [6, 7, 8, 9], "Calas vírgenes y un ritmo tranquilo."),
  d("Puerto de la Cruz", "Tenerife", 28.4148, -16.5487, ["playa", "naturaleza", "montana"], "espana", TODO_EL_ANO, "El Teide, piscinas naturales y primavera todo el año."),
  d("Las Palmas de Gran Canaria", "Gran Canaria", 28.1235, -15.4363, ["playa", "ciudad"], "espana", TODO_EL_ANO, "Playa de Las Canteras y dunas de Maspalomas, también en invierno."),
  d("Jaca", "Pirineo aragonés", 42.5698, -0.5497, ["montana", "naturaleza"], "espana", [1, 2, 3, 6, 7, 8, 9, 12], "Ordesa en verano, esquí en invierno."),
  d("Salamanca", "Castilla y León", 40.9701, -5.6635, ["cultura", "fiesta"], "espana", PRIMAVERA_OTONO, "La Plaza Mayor más bonita y ambiente universitario."),
  d("Toledo", "Castilla-La Mancha", 39.8628, -4.0273, ["cultura"], "espana", PRIMAVERA_OTONO, "Tres culturas en un casco histórico de cuento."),
  d("Segovia", "Castilla y León", 40.9429, -4.1088, ["cultura", "gastronomia"], "espana", TODO_EL_ANO, "El acueducto, el Alcázar y cochinillo."),
  d("Logroño", "La Rioja", 42.4627, -2.445, ["gastronomia", "fiesta"], "espana", [4, 5, 6, 9, 10], "La calle Laurel, bodegas y viñedos en vendimia."),
  d("Cadaqués", "Costa Brava, Girona", 42.2888, 3.2779, ["playa", "naturaleza", "cultura"], "espana", [5, 6, 7, 8, 9], "Pueblo blanco, Dalí y el Cap de Creus."),
  d("Cuenca", "Castilla-La Mancha", 40.0704, -2.1374, ["cultura", "naturaleza"], "espana", PRIMAVERA_OTONO, "Casas colgadas y la Ciudad Encantada."),
  // Europa
  d("Lisboa", "Portugal", 38.7223, -9.1393, ["ciudad", "cultura", "gastronomia", "fiesta"], "europa", PRIMAVERA_OTONO, "Tranvías, miradores, pastéis de nata y fado."),
  d("Oporto", "Portugal", 41.1579, -8.6291, ["ciudad", "gastronomia", "cultura"], "europa", SIN_INVIERNO, "Ribeira, bodegas de vino de Oporto y azulejos."),
  d("Lagos", "Algarve, Portugal", 37.1028, -8.6742, ["playa", "naturaleza"], "europa", [5, 6, 7, 8, 9, 10], "Acantilados dorados y calas de postal."),
  d("París", "Francia", 48.8566, 2.3522, ["ciudad", "cultura", "gastronomia"], "europa", PRIMAVERA_OTONO, "El Louvre, Montmartre y cafés en cada esquina."),
  d("Niza", "Costa Azul, Francia", 43.7102, 7.262, ["playa", "ciudad"], "europa", [5, 6, 7, 8, 9], "Paseo de los Ingleses, Mónaco y pueblos colgados."),
  d("Roma", "Italia", 41.9028, 12.4964, ["ciudad", "cultura", "gastronomia"], "europa", PRIMAVERA_OTONO, "El Coliseo, el Vaticano y la mejor pasta."),
  d("Florencia", "Toscana, Italia", 43.7696, 11.2558, ["cultura", "gastronomia", "ciudad"], "europa", PRIMAVERA_OTONO, "Renacimiento en cada calle y la Toscana alrededor."),
  d("Venecia", "Italia", 45.4408, 12.3155, ["cultura", "ciudad"], "europa", [3, 4, 5, 9, 10, 11], "Canales, góndolas y perderse sin mapa."),
  d("Amalfi", "Costa Amalfitana, Italia", 40.634, 14.6027, ["playa", "gastronomia", "naturaleza"], "europa", [5, 6, 7, 8, 9], "Pueblos de colores sobre el mar y limoncello."),
  d("Ámsterdam", "Países Bajos", 52.3676, 4.9041, ["ciudad", "cultura", "fiesta"], "europa", SIN_INVIERNO, "Canales, bicis y museos de primera."),
  d("Londres", "Reino Unido", 51.5072, -0.1276, ["ciudad", "cultura", "fiesta"], "europa", TODO_EL_ANO, "Museos gratis, mercados y musicales."),
  d("Edimburgo", "Escocia", 55.9533, -3.1883, ["ciudad", "cultura", "naturaleza"], "europa", [5, 6, 7, 8, 9], "Castillo, Old Town y las Highlands cerca."),
  d("Dublín", "Irlanda", 53.3498, -6.2603, ["ciudad", "fiesta"], "europa", SIN_INVIERNO, "Pubs con música en directo y acantilados cerca."),
  d("Praga", "República Checa", 50.0755, 14.4378, ["ciudad", "cultura", "fiesta"], "europa", [4, 5, 6, 9, 10, 12], "Puente de Carlos, cerveza y mercadillos de Navidad."),
  d("Budapest", "Hungría", 47.4979, 19.0402, ["ciudad", "cultura", "fiesta"], "europa", [4, 5, 6, 9, 10, 12], "Balnearios termales, el Parlamento y bares en ruinas."),
  d("Berlín", "Alemania", 52.52, 13.405, ["ciudad", "cultura", "fiesta"], "europa", SIN_INVIERNO, "Historia reciente, arte urbano y noche sin fin."),
  d("Viena", "Austria", 48.2082, 16.3738, ["ciudad", "cultura"], "europa", [4, 5, 6, 9, 10, 12], "Palacios, cafés históricos y música clásica."),
  d("Interlaken", "Alpes, Suiza", 46.6863, 7.8632, ["montana", "naturaleza"], "europa", [6, 7, 8, 9, 12, 1, 2], "Lagos, glaciares y trenes de montaña."),
  d("Bergen", "Fiordos, Noruega", 60.3913, 5.3221, ["naturaleza", "montana"], "europa", [6, 7, 8], "La puerta de los fiordos."),
  d("Reikiavik", "Islandia", 64.1466, -21.9426, ["naturaleza"], "europa", [6, 7, 8, 9, 2, 3], "Géiseres, cascadas y auroras boreales."),
  d("Dubrovnik", "Croacia", 42.6507, 18.0944, ["playa", "cultura"], "europa", [5, 6, 9, 10], "Murallas sobre el Adriático e islas."),
  d("Atenas", "Grecia", 37.9838, 23.7275, ["cultura", "ciudad", "playa"], "europa", [4, 5, 6, 9, 10], "La Acrópolis y las islas a un ferry."),
  d("Brujas", "Bélgica", 51.2093, 3.2247, ["cultura", "gastronomia"], "europa", [4, 5, 6, 9, 12], "Canales medievales, chocolate y cerveza."),
  d("Estambul", "Turquía", 41.0082, 28.9784, ["ciudad", "cultura", "gastronomia"], "europa", [4, 5, 6, 9, 10], "Entre Europa y Asia: mezquitas, bazares y el Bósforo."),
  // Más lejos
  d("Marrakech", "Marruecos", 31.6295, -7.9811, ["cultura", "gastronomia"], "lejos", [3, 4, 5, 10, 11], "Zocos, riads y el desierto a un día."),
  d("Nueva York", "Estados Unidos", 40.7128, -74.006, ["ciudad", "cultura", "fiesta"], "lejos", [4, 5, 6, 9, 10, 11, 12], "La ciudad que nunca duerme."),
  d("Ciudad de México", "México", 19.4326, -99.1332, ["ciudad", "cultura", "gastronomia"], "lejos", [11, 12, 1, 2, 3, 4], "Museos, pirámides cerca y tacos en cada esquina."),
  d("Cancún", "Caribe, México", 21.1619, -86.8515, ["playa", "naturaleza"], "lejos", [12, 1, 2, 3, 4], "Caribe turquesa, cenotes y ruinas mayas."),
  d("Buenos Aires", "Argentina", -34.6037, -58.3816, ["ciudad", "gastronomia", "fiesta"], "lejos", [3, 4, 5, 9, 10, 11], "Tango, asado y barrios con mucho carácter."),
  d("Tokio", "Japón", 35.6762, 139.6503, ["ciudad", "cultura", "gastronomia"], "lejos", [3, 4, 5, 10, 11], "Templos, neones y cerezos en flor."),
  d("Bangkok", "Tailandia", 13.7563, 100.5018, ["ciudad", "gastronomia", "fiesta"], "lejos", [11, 12, 1, 2], "Templos dorados, mercados y comida callejera."),
  d("Ubud", "Bali, Indonesia", -8.5069, 115.2625, ["naturaleza", "cultura", "playa"], "lejos", [5, 6, 7, 8, 9], "Arrozales, templos y playas cerca."),
];

/** Qué intereses de la propuesta encajan con cada gana, para dejarlos ya marcados. */
export const INTERESES_POR_GANA: Record<Gana, Interes[]> = {
  playa: ["playa"],
  montana: ["naturaleza", "ocio"],
  ciudad: ["monumentos", "cultura"],
  naturaleza: ["naturaleza", "ocio"],
  gastronomia: ["gastronomia"],
  fiesta: ["ocio", "gastronomia"],
  cultura: ["cultura", "monumentos"],
};

export interface Sugerencia {
  destino: DestinoInspiracion;
  puntos: number;
  /** Por qué encaja, en pocas palabras, para enseñarlo en la tarjeta. */
  motivos: string[];
}

const NOMBRE_GANA: Record<Gana, string> = {
  playa: "Playa",
  montana: "Montaña",
  ciudad: "Ciudad",
  naturaleza: "Naturaleza",
  gastronomia: "Comer bien",
  fiesta: "Ambiente",
  cultura: "Cultura",
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export type GrupoViaje = "solo" | "pareja" | "amigos" | "familia";

/** Qué suele ir mejor según con quién viajas, y cómo se dice en la tarjeta. */
const POR_GRUPO: Record<GrupoViaje, { suma: Gana[]; resta: Gana[]; motivo: string }> = {
  familia: { suma: ["playa", "naturaleza"], resta: ["fiesta"], motivo: "Bien para ir en familia" },
  amigos: { suma: ["fiesta", "playa", "gastronomia"], resta: [], motivo: "Plan de amigos" },
  pareja: { suma: ["gastronomia", "cultura"], resta: [], motivo: "Escapada en pareja" },
  solo: { suma: ["ciudad", "cultura"], resta: [], motivo: "Fácil para ir solo" },
};

/**
 * Los destinos que encajan, de más a menos.
 *
 * Pesa sobre todo lo que te apetece; luego la época, la distancia, que dé
 * tiempo y con quién vas. Lo que no encaja no se enseña, ni siquiera al pedir
 * "otros": antes salían Tokio para un finde o playas en enero en la segunda
 * tanda. Si se acaban, la pantalla lo dice y deja abrir la búsqueda.
 *
 * Fuera de lista:
 *  - lo que no tiene nada de lo que te apetece;
 *  - "lejos" en menos de 5 días (no compensa el vuelo);
 *  - playa fuera de su temporada cuando lo que pides es playa.
 */
export function sugerirDestinos(
  { ganas, alcance, mes, dias, grupo = null }: { ganas: Gana[]; alcance: Alcance | "igual"; mes: number; dias: number; grupo?: GrupoViaje | null },
  lista: DestinoInspiracion[] = DESTINOS_INSPIRACION,
): Sugerencia[] {
  return lista
    .filter((destino) => {
      if (ganas.length && !ganas.some((g) => destino.ganas.includes(g))) return false;
      if (alcance !== "igual" && destino.alcance !== alcance) return false;
      if (destino.alcance === "lejos" && dias < 5) return false;
      if (destino.alcance === "europa" && dias < 2) return false;
      const soloPlaya = ganas.includes("playa") && !destino.meses.includes(mes);
      if (soloPlaya && ganas.every((g) => g === "playa" || !destino.ganas.includes(g))) return false;
      return true;
    })
    .map((destino) => {
      const coinciden = ganas.filter((g) => destino.ganas.includes(g));
      let puntos = coinciden.length * 3;
      const motivos = coinciden.map((g) => NOMBRE_GANA[g]);

      if (destino.meses.includes(mes)) {
        puntos += 3;
        motivos.push(`Buena época en ${MESES[mes - 1]}`);
      } else {
        puntos -= 4;
      }

      if (alcance === "igual") {
        // Sin preferencia, lo cercano primero en viajes cortos.
        if (dias <= 3 && destino.alcance === "espana") puntos += 2;
        if (dias <= 4 && destino.alcance === "europa") puntos -= 1;
      }
      if (destino.alcance === "lejos" && dias >= 8) puntos += 1;

      if (grupo) {
        const g = POR_GRUPO[grupo];
        const encaja = g.suma.filter((x) => destino.ganas.includes(x)).length;
        puntos += Math.min(2, encaja);
        if (g.resta.some((x) => destino.ganas.includes(x)) && destino.ganas.length <= 2) puntos -= 2;
        if (encaja > 0) motivos.push(g.motivo);
      }

      return { destino, puntos, motivos };
    })
    .filter((s) => s.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos || a.destino.nombre.localeCompare(b.destino.nombre, "es"));
}
