import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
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
      const city = citySchema.parse(variables.city);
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
    },
  );
}
