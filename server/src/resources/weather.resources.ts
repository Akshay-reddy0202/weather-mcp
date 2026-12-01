import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { WEATHER_DESCRIPTIONS } from "../utils/weather-codes.js";
import { citySchema } from "../schemas/weather.schema.js";
import { getLocationForCity } from "../services/open-meteo.service.js";

export function registerWeatherResources(server: McpServer): void {
  server.registerResource(
    "weather-codes",
    "weather://weather-codes",
    {
      title: "Weather Codes",
      description:
        "A reference of WMO weather codes and their corresponding weather descriptions.",
      mimeType: "application/json",
    },
    async (uri) => {
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(WEATHER_DESCRIPTIONS, null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    "city-information",
    new ResourceTemplate("weather://cities/{city}", { list: undefined }),
    {
      title: "City Information",
      description:
        "Retrieve geographical information for a city using its name.",
      mimeType: "application/json",
    },

    async (uri, variables) => {
      try {
        const rawCity = Array.isArray(variables.city)
          ? variables.city[0]
          : variables.city;
        const decodedCity =
          typeof rawCity === "string" ? decodeURIComponent(rawCity) : rawCity;
        const city = citySchema.parse(decodedCity);
        const location = await getLocationForCity(city);

        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(location, null, 2),
            },
          ],
        };
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(
            `Invalid city name: ${error.issues[0]?.message ?? "invalid input"}`,
          );
        }
        throw error instanceof Error
          ? error
          : new Error("Failed to load city information.");
      }
    },
  );
}
