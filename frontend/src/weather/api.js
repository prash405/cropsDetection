// Weather and place lookups. All three services are free and need no API key.
//   Forecast:        https://open-meteo.com
//   Place search:    https://open-meteo.com/en/docs/geocoding-api
//   Reverse lookup:  https://www.bigdatacloud.net (client-side reverse geocoding)

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";
const REVERSE_URL = "https://api.bigdatacloud.net/data/reverse-geocode-client";

const cache = new Map();
const TTL = 10 * 60 * 1000;

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export async function fetchForecast(lat, lon) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  const q = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day",
    hourly: "temperature_2m,relative_humidity_2m,soil_moisture_3_to_9cm",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration",
    forecast_days: 7,
    timezone: "auto",
  });
  const data = await getJson(`${FORECAST_URL}?${q}`);
  cache.set(key, { at: Date.now(), data });
  return data;
}

/** Search places by name. Returns [{ name, detail, lat, lon }]. */
export async function searchPlaces(name, lang) {
  const q = new URLSearchParams({ name, count: 6, language: lang });
  const data = await getJson(`${SEARCH_URL}?${q}`);
  return (data.results ?? []).map((r) => ({
    name: r.name,
    detail: [r.admin3 !== r.name ? r.admin3 : null, r.admin2, r.admin1, r.country]
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i)
      .join(", "),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

/** Name of the place at a point. Returns { title, detail } or null. */
export async function reversePlace(lat, lon, lang) {
  // The service has no Marathi names, but Marathi and Hindi use the same Devanagari
  // spelling for most place names, so Marathi falls back to Hindi.
  const l = lang === "mr" ? "hi" : lang;
  const q = new URLSearchParams({ latitude: lat, longitude: lon, localityLanguage: l });
  const d = await getJson(`${REVERSE_URL}?${q}`);
  const district = d.localityInfo?.administrative?.find((a) => /district|जिल्हा|ज़िला|जिला/i.test(`${a.description ?? ""} ${a.name}`))?.name;
  const title = d.locality || d.city || district || d.principalSubdivision;
  if (!title) return null;
  const detail = [d.city, district, d.principalSubdivision, d.countryName]
    .filter(Boolean)
    .filter((v, i, a) => v !== title && a.indexOf(v) === i)
    .join(", ");
  return { title, detail };
}

export function getBrowserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject({ code: "unsupported" });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject({ code: e.code === 1 ? "denied" : "failed" }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

// ---------- Weather codes (WMO) ----------
export function weatherKind(code) {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67)) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunder";
  return "overcast";
}

// ---------- Simple farm advice ----------
const sum = (a) => a.reduce((s, v) => s + (v ?? 0), 0);

/**
 * Rule-based advice from forecast data. These are rough guides, not predictions of
 * a particular disease. Thresholds:
 *   spray:      avoid if today's wind max > 15 km/h, rain chance >= 50% or rain >= 2 mm
 *   irrigation: skip if 3-day rain >= 10 mm; needed if rain < half of 3-day evapotranspiration
 *   fungal:     count hours in the next 72 h with humidity >= 85% and 10-30 C
 *               (>= 24 h high, >= 10 h medium)
 */
export function buildAdvice(f) {
  const d = f.daily;
  const h = f.hourly;

  const wind = d.wind_speed_10m_max[0] ?? 0;
  const pop = d.precipitation_probability_max[0] ?? 0;
  const rainToday = d.precipitation_sum[0] ?? 0;
  const spray = wind > 15 || pop >= 50 || rainToday >= 2 ? "bad" : "ok";

  const rain3 = sum(d.precipitation_sum.slice(0, 3));
  const et3 = sum(d.et0_fao_evapotranspiration.slice(0, 3));
  const irrigation = rain3 >= 10 ? "skip" : rain3 < 0.5 * et3 ? "needed" : "check";

  const nowHour = f.current.time.slice(0, 13) + ":00";
  let start = h.time.findIndex((t) => t >= nowHour);
  if (start < 0) start = 0;
  let humidHours = 0;
  for (let i = start; i < Math.min(start + 72, h.time.length); i++) {
    const rh = h.relative_humidity_2m[i];
    const t = h.temperature_2m[i];
    if (rh >= 85 && t >= 10 && t <= 30) humidHours++;
  }
  const risk = humidHours >= 24 ? "high" : humidHours >= 10 ? "medium" : "low";

  const maxT = Math.max(...d.temperature_2m_max.slice(0, 3));
  const minT = Math.min(...d.temperature_2m_min.slice(0, 3));

  return {
    spray,
    irrigation,
    risk,
    humidHours,
    heat: maxT >= 38 ? Math.round(maxT) : null,
    cold: minT <= 8 ? Math.round(minT) : null,
    maxPop3: Math.max(...d.precipitation_probability_max.slice(0, 3).map((v) => v ?? 0)),
  };
}
