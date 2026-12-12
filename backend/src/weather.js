import { AppError, fail, text } from "./errors.js";

const CAMPUS_COORDINATES = {
  "uw-tacoma": { latitude: 47.2446, longitude: -122.4376 },
  "uw-bothell": { latitude: 47.759, longitude: -122.1908 },
  "uw-seattle": { latitude: 47.6553, longitude: -122.3035 },
};

const WEATHER_CODES = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

export function createWeatherService(db, { fetcher = fetch, ttlMs = 300000 } = {}) {
  const cache = new Map();

  return async function getCampusWeather(rawSchoolId = "uw-tacoma") {
    const schoolId = text(rawSchoolId, "schoolId", { max: 40 });
    const school = await db
      .prepare("SELECT id, name FROM schools WHERE id = ? AND active = 1")
      .get(schoolId);
    if (!school) fail(404, "NOT_FOUND", "School not found.");
    const coords = CAMPUS_COORDINATES[school.id];
    if (!coords) fail(404, "NOT_FOUND", "Weather coordinates are not configured for this campus.");

    const cached = cache.get(school.id);
    if (cached && ttlMs > 0 && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(coords.latitude));
    url.searchParams.set("longitude", String(coords.longitude));
    url.searchParams.set("current", "temperature_2m,precipitation,weather_code,wind_speed_10m");
    url.searchParams.set("temperature_unit", "fahrenheit");
    url.searchParams.set("wind_speed_unit", "mph");
    url.searchParams.set("precipitation_unit", "inch");

    let response;
    try {
      response = await fetcher(url.href, {
        signal: AbortSignal.timeout(4000),
        headers: { accept: "application/json" },
      });
    } catch {
      throw new AppError(503, "EXTERNAL_API_UNAVAILABLE", "Campus weather is temporarily unavailable.");
    }

    if (!response.ok) {
      throw new AppError(503, "EXTERNAL_API_UNAVAILABLE", "Campus weather is temporarily unavailable.");
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new AppError(503, "EXTERNAL_API_UNAVAILABLE", "Campus weather returned an invalid response.");
    }

    const current = payload?.current;
    if (
      !current ||
      typeof current.temperature_2m !== "number" ||
      typeof current.weather_code !== "number"
    ) {
      throw new AppError(503, "EXTERNAL_API_UNAVAILABLE", "Campus weather data was incomplete.");
    }

    const value = {
      schoolId: school.id,
      schoolName: school.name,
      temperatureF: current.temperature_2m,
      windMph: typeof current.wind_speed_10m === "number" ? current.wind_speed_10m : 0,
      precipitationIn: typeof current.precipitation === "number" ? current.precipitation : 0,
      weatherCode: current.weather_code,
      condition: WEATHER_CODES[current.weather_code] || "Current conditions",
      observedAt: typeof current.time === "string" ? current.time : new Date().toISOString(),
      source: "open-meteo",
    };

    if (ttlMs > 0) {
      cache.set(school.id, { value, expiresAt: Date.now() + ttlMs });
    }
    return value;
  };
}
