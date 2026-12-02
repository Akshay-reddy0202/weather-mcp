import * as z from "zod/v4";

export const citySchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[\p{L}\s\-',.]+$/u, "City name contains invalid characters");

export const weatherOutputSchema = z.object({
  city: z.string(),
  country: z.string(),

  condition: z.string(),
  weatherCode: z.number(),
  isDay: z.boolean(),

  temperature: z.number(),
  feelsLike: z.number(),
  humidity: z.number(),

  cloudCover: z.number(),
  precipitation: z.number(),
  rain: z.number(),
  showers: z.number(),
  snowfall: z.number(),

  windSpeed: z.number(),
  windDirection: z.number(),
  windGusts: z.number(),

  pressureMsl: z.number(),
  surfacePressure: z.number(),
});

export type WeatherData = z.infer<typeof weatherOutputSchema>;

export const forecastOutputSchema = z.object({
  city: z.string(),
  country: z.string(),

  forecast: z.array(
    z.object({
      date: z.string(),
      condition: z.string(),
      weatherCode: z.number(),

      temperatureMax: z.number(),
      temperatureMin: z.number(),

      precipitation: z.number(),
      precipitationProbability: z.number(),

      windSpeedMax: z.number(),

      sunrise: z.string(),
      sunset: z.string(),
    }),
  ),
});

export type ForecastData = z.infer<typeof forecastOutputSchema>;

export const citySearchOutputSchema = z.object({
  results: z.array(
    z.object({
      name: z.string(),
      country: z.string(),
      admin1: z.string().optional(),
      latitude: z.number(),
      longitude: z.number(),
      timezone: z.string().optional(),
      population: z.number().optional(),
    }),
  ),
});

export type CitySearchData = z.infer<typeof citySearchOutputSchema>;

export const openMeteoGeocodingSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        country: z.string().default("Unknown"),
        admin1: z.string().optional(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string().optional(),
        population: z.number().optional(),
      }),
    )
    .optional(),
});

export const openMeteoCurrentWeatherSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    apparent_temperature: z.number(),
    is_day: z.number(),
    precipitation: z.number(),
    rain: z.number(),
    showers: z.number(),
    snowfall: z.number(),
    weather_code: z.number(),
    cloud_cover: z.number(),
    pressure_msl: z.number(),
    surface_pressure: z.number(),
    wind_speed_10m: z.number(),
    wind_direction_10m: z.number(),
    wind_gusts_10m: z.number(),
  }),
});

export const openMeteoForecastSchema = z
  .object({
    daily: z.object({
      time: z.array(z.string()),
      weather_code: z.array(z.number()),
      temperature_2m_max: z.array(z.number()),
      temperature_2m_min: z.array(z.number()),
      precipitation_sum: z.array(z.number()),
      precipitation_probability_max: z.array(z.number()),
      wind_speed_10m_max: z.array(z.number()),
      sunrise: z.array(z.string()),
      sunset: z.array(z.string()),
    }),
  })
  .refine(
    ({ daily }) => {
      const len = daily.time.length;
      return (
        daily.weather_code.length === len &&
        daily.temperature_2m_max.length === len &&
        daily.temperature_2m_min.length === len &&
        daily.precipitation_sum.length === len &&
        daily.precipitation_probability_max.length === len &&
        daily.wind_speed_10m_max.length === len &&
        daily.sunrise.length === len &&
        daily.sunset.length === len
      );
    },
    { message: "Mismatched daily forecast array lengths." },
  );
