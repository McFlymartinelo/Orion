import { getCachedIndoorOutdoorTemperatures } from './netatmoClient.js';

// Open-Meteo : prévisions gratuites, sans clé API. La position vient de la
// station Netatmo (place.latitude / place.longitude), avec un repli sur
// WEATHER_LAT / WEATHER_LON pour les installations sans station.
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_TTL_MS = 15 * 60 * 1000;

const CONDITION_BY_CODE = new Map([
  [0, 'clear'],
  [1, 'partly'],
  [2, 'partly'],
  [3, 'cloudy'],
  [45, 'fog'],
  [48, 'fog'],
  [51, 'drizzle'],
  [53, 'drizzle'],
  [55, 'drizzle'],
  [56, 'drizzle'],
  [57, 'drizzle'],
  [61, 'rain'],
  [63, 'rain'],
  [65, 'rain'],
  [66, 'rain'],
  [67, 'rain'],
  [71, 'snow'],
  [73, 'snow'],
  [75, 'snow'],
  [77, 'snow'],
  [80, 'rain'],
  [81, 'rain'],
  [82, 'rain'],
  [85, 'snow'],
  [86, 'snow'],
  [95, 'storm'],
  [96, 'storm'],
  [99, 'storm'],
]);

const LABELS = {
  clear: 'Ciel dégagé',
  partly: 'Peu nuageux',
  cloudy: 'Nuageux',
  fog: 'Brouillard',
  drizzle: 'Bruine',
  rain: 'Pluie',
  snow: 'Neige',
  storm: 'Orage',
};

const conditionFor = (code) => {
  if (code == null || code === '') return 'cloudy';
  return CONDITION_BY_CODE.get(Number(code)) ?? 'cloudy';
};
const labelFor = (condition) => LABELS[condition] ?? 'Temps calme';
const numberOrNull = (value) =>
  value == null || value === '' || Number.isNaN(Number(value)) ? null : Number(value);
const round = (value) => (value == null ? null : Math.round(Number(value) * 10) / 10);

let cache = { key: null, payload: null, fetchedAt: 0 };
let inFlight = null;
let lastPosition = null;

function coord(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function resolvePosition() {
  let place = null;
  try {
    const climate = await getCachedIndoorOutdoorTemperatures();
    place = climate?.place ?? null;
  } catch {
    // Netatmo indisponible : on réutilise la dernière position connue, puis les
    // coordonnées du fichier .env.
  }

  const location = Array.isArray(place?.location) ? place.location : [];
  // L'API Netatmo renvoie `location: [longitude, latitude]` (et non
  // `latitude`/`longitude`). On accepte les deux formes.
  const placeLatitude = coord(place?.latitude ?? location[1]);
  const placeLongitude = coord(place?.longitude ?? location[0]);

  const latitude = placeLatitude ?? lastPosition?.latitude ?? coord(process.env.WEATHER_LAT);
  const longitude =
    placeLongitude ?? lastPosition?.longitude ?? coord(process.env.WEATHER_LON);

  if (latitude == null || longitude == null) {
    throw new Error(
      'Position météo indisponible : connectez Netatmo ou renseignez WEATHER_LAT / WEATHER_LON.'
    );
  }

  lastPosition = {
    latitude,
    longitude,
    city: place?.city ?? lastPosition?.city ?? null,
    country: place?.country ?? lastPosition?.country ?? null,
  };
  return lastPosition;
}

async function requestForecast(position) {
  const params = new URLSearchParams({
    latitude: String(position.latitude),
    longitude: String(position.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily:
      'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset',
    timezone: 'auto',
    forecast_days: '4',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let res;
  try {
    res = await fetch(`${FORECAST_URL}?${params.toString()}`, { signal: controller.signal });
  } catch (err) {
    throw new Error(
      err.name === 'AbortError' ? 'Open-Meteo : délai dépassé' : `Open-Meteo : ${err.message}`
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Open-Meteo HTTP ${res.status}${text ? ` : ${text.slice(0, 160)}` : ''}`);
  }
  return res.json();
}

function normalize(json, position) {
  const current = json.current ?? {};
  const currentCode = Number(current.weather_code);
  const currentCondition = conditionFor(currentCode);

  const hourlyTimes = json.hourly?.time ?? [];
  const now = Date.now();
  const hourly = [];
  for (let i = 0; i < hourlyTimes.length; i += 1) {
    const at = new Date(hourlyTimes[i]).getTime();
    if (!Number.isFinite(at) || at < now - 30 * 60 * 1000) continue;
    const code = Number(json.hourly?.weather_code?.[i]);
    hourly.push({
      at: hourlyTimes[i],
      temp: round(json.hourly?.temperature_2m?.[i]),
      precipProb: numberOrNull(json.hourly?.precipitation_probability?.[i]),
      code,
      condition: conditionFor(code),
    });
    if (hourly.length === 12) break;
  }

  // Températures seules, de ce matin à dans 3 jours : le programme de chauffage
  // compare les départs du lendemain, ou de lundi depuis vendredi soir.
  const hourlyTemps = hourlyTimes
    .map((at, i) => ({ at, temp: round(json.hourly?.temperature_2m?.[i]) }))
    .filter((point) => point.temp != null);

  const dailyCode = Number(json.daily?.weather_code?.[0]);
  const dailyCondition = conditionFor(dailyCode);

  return {
    available: true,
    place: { city: position.city, country: position.country },
    current: {
      at: current.time ?? null,
      temp: round(current.temperature_2m),
      feels: round(current.apparent_temperature),
      humidity: numberOrNull(current.relative_humidity_2m),
      wind: round(current.wind_speed_10m),
      precipitation: round(current.precipitation),
      code: currentCode,
      condition: currentCondition,
      label: labelFor(currentCondition),
      isDay: current.is_day !== 0,
    },
    hourly,
    hourlyTemps,
    daily: {
      min: round(json.daily?.temperature_2m_min?.[0]),
      max: round(json.daily?.temperature_2m_max?.[0]),
      precipProb: numberOrNull(json.daily?.precipitation_probability_max?.[0]),
      code: dailyCode,
      condition: dailyCondition,
      label: labelFor(dailyCondition),
      sunrise: json.daily?.sunrise?.[0] ?? null,
      sunset: json.daily?.sunset?.[0] ?? null,
    },
    updatedAt: new Date().toISOString(),
  };
}

/** Prévisions normalisées pour le widget Météo (cache 15 min, appels mutualisés). */
export async function getWeatherForecast() {
  try {
    const position = await resolvePosition();
    const key = `${position.latitude},${position.longitude}`;
    if (cache.key === key && cache.payload && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
      return cache.payload;
    }
    if (inFlight) return inFlight;

    inFlight = (async () => {
      try {
        const json = await requestForecast(position);
        const payload = normalize(json, position);
        cache = { key, payload, fetchedAt: Date.now() };
        return payload;
      } finally {
        inFlight = null;
      }
    })();

    return await inFlight;
  } catch (err) {
    // Netatmo ou Open-Meteo peut hoqueter : on garde les dernières prévisions
    // plutôt que de renvoyer un 502 et vider le widget.
    if (cache.payload) {
      return { ...cache.payload, stale: true, error: err.message };
    }
    throw err;
  }
}
