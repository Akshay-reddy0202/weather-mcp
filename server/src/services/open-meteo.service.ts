import { fetchWithInput, ensureOkResponse } from "../utils/http.js";
import { LocationData } from "../types/weather.types.js";
import { WEATHER_DESCRIPTIONS } from "../utils/weather-codes.js";
import {
  WeatherData,
  ForecastData,
  CitySearchData,
  citySearchOutputSchema,
  openMeteoGeocodingSchema,
  openMeteoCurrentWeatherSchema,
  openMeteoForecastSchema,
} from "../schemas/weather.schema.js";

export async function getLocationForCity(city: string): Promise<LocationData> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

  const geoResponse = await fetchWithInput(geoUrl);

  ensureOkResponse(geoResponse, "Location lookup");
  const rawGeoData: unknown = await geoResponse.json();
  const parsedGeo = openMeteoGeocodingSchema.safeParse(rawGeoData);

  if (!parsedGeo.success) {
    throw new Error("Unexpected response from geocoding API.");
  }

  const place = parsedGeo.data.results?.[0];

  if (!place) {
    throw new Error(`No location found for ${city}.`);
  }

  return {
    name: place.name,
    country: place.country,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

export async function getWeatherForCity(city: string): Promise<WeatherData> {
  const place = await getLocationForCity(city);
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=auto`;

  const weatherResponse = await fetchWithInput(weatherUrl);

  ensureOkResponse(weatherResponse, "Weather lookup");

  const rawWeatherData: unknown = await weatherResponse.json();
  const parsedWeather = openMeteoCurrentWeatherSchema.safeParse(rawWeatherData);
  if (!parsedWeather.success) {
    throw new Error("Unexpected response from the weather API.");
  }

  const current = parsedWeather.data.current;

  const condition =
    WEATHER_DESCRIPTIONS[current.weather_code] ?? "Unknown conditions";

  return {
    city: place.name,
    country: place.country,

    condition,
    weatherCode: current.weather_code,
    isDay: current.is_day === 1,

    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    humidity: current.relative_humidity_2m,

    cloudCover: current.cloud_cover,
    precipitation: current.precipitation,
    rain: current.rain,
    showers: current.showers,
    snowfall: current.snowfall,

    windSpeed: current.wind_speed_10m,
    windDirection: current.wind_direction_10m,
    windGusts: current.wind_gusts_10m,

    pressureMsl: current.pressure_msl,
    surfacePressure: current.surface_pressure,
  };
}

export async function getForecastForCity(
  city: string,
  days: number,
): Promise<ForecastData> {
  const place = await getLocationForCity(city);

  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&forecast_days=${days}&timezone=auto`;

  const forecastResponse = await fetchWithInput(forecastUrl);

  ensureOkResponse(forecastResponse, "Weather forecast lookup");

  const rawForecastData: unknown = await forecastResponse.json();
  const parsedForecast = openMeteoForecastSchema.safeParse(rawForecastData);

  if (!parsedForecast.success) {
    throw new Error("Unexpected response from the forecast API.");
  }

  const daily = parsedForecast.data.daily;

  const forecast = daily.time.map((date, index) => {
    const weatherCode = daily.weather_code[index];

    return {
      date,
      condition: WEATHER_DESCRIPTIONS[weatherCode] ?? "Unknown conditions",
      weatherCode,

      temperatureMax: daily.temperature_2m_max[index],
      temperatureMin: daily.temperature_2m_min[index],

      precipitation: daily.precipitation_sum[index],
      precipitationProbability: daily.precipitation_probability_max[index],

      windSpeedMax: daily.wind_speed_10m_max[index],

      sunrise: daily.sunrise[index],
      sunset: daily.sunset[index],
    };
  });
  return {
    city: place.name,
    country: place.country,
    forecast,
  };
}

export async function searchCities(query: string): Promise<CitySearchData> {
  const searchQuery = query.trim();
  if (searchQuery.length < 2) {
    throw new Error("Please provide at least 2 characters to search.");
  }

  const params = new URLSearchParams({
    name: searchQuery,
    count: "5",
    language: "en",
  });

  const searchUrl = `https://geocoding-api.open-meteo.com/v1/search?${params}`;

  const response = await fetchWithInput(searchUrl);

  ensureOkResponse(response, "City search");

  const rawData: unknown = await response.json();
  const parsedSearch = openMeteoGeocodingSchema.safeParse(rawData);

  if (!parsedSearch.success) {
    throw new Error("Unexpected response from geocoding API.");
  }

  const results = parsedSearch.data.results ?? [];

  const citySearchResult: CitySearchData = {
    results: results.map((location) => ({
      name: location.name,
      country: location.country,
      admin1: location.admin1,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      population: location.population,
    })),
  };

  return citySearchOutputSchema.parse(citySearchResult);
}
