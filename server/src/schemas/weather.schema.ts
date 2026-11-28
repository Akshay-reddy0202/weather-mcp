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
