import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  citySchema,
  weatherOutputSchema,
  forecastOutputSchema,
  citySearchOutputSchema,
} from "../schemas/weather.schema.js";
import {
  getWeatherForCity,
  getForecastForCity,
  searchCities,
} from "../services/open-meteo.service.js";
import {
  formatCurrentWeather,
  formatForecast,
  formatCitySearch,
} from "../utils/formatters.js";

export function registerWeatherTools(server: McpServer): void {
  server.registerTool(
    "get_current_weather",
    {
      description: "Get the current weather for a city",
      inputSchema: z.object({
        city: citySchema.describe("City name, e.g. London"),
      }),
      outputSchema: weatherOutputSchema,
    },
    async ({ city }) => {
      try {
        const weather = await getWeatherForCity(city);

        return {
          content: [
            {
              type: "text" as const,
              text: formatCurrentWeather(weather),
            },
          ],
          structuredContent: weather,
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text" as const,
              text:
                error instanceof Error
                  ? error.message
                  : "Weather lookup failed",
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "get_weather_forecast",
    {
      description: "Get the daily weather forecast for a city",
      inputSchema: z.object({
        city: citySchema.describe("City name, e.g. London"),
        days: z
          .number()
          .int()
          .min(1)
          .max(7)
          .default(3)
          .describe("Number of forecast days (1–7)"),
      }),
      outputSchema: forecastOutputSchema,
    },
    async ({ city, days }) => {
      try {
        const forecastData = await getForecastForCity(city, days);

        return {
          content: [
            { type: "text" as const, text: formatForecast(forecastData) },
          ],
          structuredContent: forecastData,
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text" as const,
              text:
                error instanceof Error
                  ? error.message
                  : "Weather forecast lookup failed",
            },
          ],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "search_city",
    {
      description:
        "Search for cities by name and return matching locations with their country, region, latitude, and longitude.",
      inputSchema: z.object({
        query: z
          .string()
          .trim()
          .min(2)
          .max(100)
          .describe("City name to search for"),
      }),
      outputSchema: citySearchOutputSchema,
    },
    async ({ query }) => {
      try {
        const citySearchData = await searchCities(query);

        return {
          content: [
            {
              type: "text" as const,
              text: formatCitySearch(citySearchData, query),
            },
          ],
          structuredContent: citySearchData,
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text" as const,
              text:
                error instanceof Error ? error.message : "City search failed.",
            },
          ],
          isError: true,
        };
      }
    },
  );
}
