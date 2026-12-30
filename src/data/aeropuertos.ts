/**
 * Códigos de aeropuerto (o de ciudad, si tiene varios) de los destinos más
 * buscados, para que Skyscanner abra ya con la búsqueda hecha: su dirección
 * los necesita, y no entiende nombres escritos como Google Flights.
 *
 * Los de ciudad con varios aeropuertos van en el formato de Skyscanner
 * ("lond", "pari"…), que busca en todos a la vez.
 *
 * Si una ciudad no está aquí, Skyscanner simplemente no se ofrece y queda
 * Google Flights, que sí entiende cualquier nombre.
 */
const CODIGOS: Record<string, string> = {
  // España
  madrid: "mad",
  barcelona: "bcn",
  bilbao: "bio",
  "san sebastian": "eas",
  donostia: "eas",
  vitoria: "vit",
  santander: "sdr",
  sevilla: "svq",
  valencia: "vlc",
  malaga: "agp",
  alicante: "alc",
  murcia: "rmu",
  granada: "grx",
  almeria: "lei",
  jerez: "xry",
  cadiz: "xry",
  "palma de mallorca": "pmi",
  palma: "pmi",
  mallorca: "pmi",
  menorca: "mah",
  ibiza: "ibz",
  "gran canaria": "lpa",
  "las palmas": "lpa",
  tenerife: "tci",
  lanzarote: "ace",
  fuerteventura: "fue",
  "la palma": "spc",
  zaragoza: "zaz",
  asturias: "ovd",
  oviedo: "ovd",
  gijon: "ovd",
  "a coruna": "lcg",
  "la coruna": "lcg",
  santiago: "scq",
  "santiago de compostela": "scq",
  vigo: "vgo",
  valladolid: "vll",
  leon: "len",
  pamplona: "pna",
  logrono: "rjl",
  girona: "gro",
  reus: "reu",
  badajoz: "bjz",
  // Europa
  lisboa: "lis",
  oporto: "opo",
  porto: "opo",
  faro: "fao",
  londres: "lond",
  london: "lond",
  paris: "pari",
  roma: "rome",
  milan: "mila",
  venecia: "vce",
  florencia: "flr",
  napoles: "nap",
  bolonia: "blq",
  turin: "trn",
  palermo: "pmo",
  catania: "cta",
  berlin: "ber",
  munich: "muc",
  frankfurt: "fra",
  hamburgo: "ham",
  colonia: "cgn",
  amsterdam: "ams",
  bruselas: "brus",
  viena: "vie",
  praga: "prg",
  budapest: "bud",
  varsovia: "wars",
  cracovia: "krk",
  dublin: "dub",
  edimburgo: "edi",
  manchester: "man",
  copenhague: "cph",
  estocolmo: "stoc",
  oslo: "osl",
  helsinki: "hel",
  reikiavik: "rey",
  atenas: "ath",
  estambul: "ista",
  zurich: "zrh",
  ginebra: "gva",
  niza: "nce",
  marsella: "mrs",
  lyon: "lys",
  burdeos: "bod",
  toulouse: "tls",
  dubrovnik: "dbv",
  split: "spu",
  malta: "mla",
  // Más lejos
  marrakech: "rak",
  "nueva york": "nyca",
  "new york": "nyca",
  miami: "mia",
  "los angeles": "lax",
  "san francisco": "sfo",
  cancun: "cun",
  "ciudad de mexico": "mexa",
  "buenos aires": "bue",
  "la habana": "hav",
  tokio: "tyoa",
  bangkok: "bkkt",
  dubai: "dxba",
};

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * El código para un nombre escrito a mano: "Bilbao", "Lisboa, Portugal" o
 * "París" valen. Mira primero el texto entero y luego lo que hay antes de la
 * primera coma, que es la ciudad casi siempre.
 */
export function codigoAeropuerto(nombre: string): string | null {
  const entero = normalizar(nombre);
  if (!entero) return null;
  if (CODIGOS[entero]) return CODIGOS[entero];
  const ciudad = normalizar(nombre.split(",")[0] ?? "");
  return CODIGOS[ciudad] ?? null;
}
