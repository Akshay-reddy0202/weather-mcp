import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

async function getWeatherForCity(city: string): Promise<string> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

  const geoResponse = await fetch(geoUrl);

  if (!geoResponse.ok) {
    throw new Error("Unable to find location.");
  }

  const geoData = await geoResponse.json();
  const place = geoData.results?.[0];

  if (!place) {
    throw new Error(`No location found for ${city}.`);
  }

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`;

  const weatherResponse = await fetch(weatherUrl);

  if (!weatherResponse.ok) {
    throw new Error("Unable to fetch weather data");
  }

  const weatherData = await weatherResponse.json();
  const current = weatherData.current;

  const descriptions: Record<number, string> = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snowfall",
    80: "Rain showers",
    95: "Thunderstorm",
  };

  const condition = descriptions[current.weather_code] ?? "Unknown conditions";

  return `Weather in ${place.name},${place.country}:
  Temperature: ${current.temperature_2m}°C
  Feels like: ${current.apparent_temperature}°C
  Humidity: ${current.relative_humidity_2m}%  
  Wind speed: ${current.wind_speed_10m} km/h
  Condition: ${condition}`;
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "weather-mcp-server",
    version: "1.0.0",
  });

 server.registerTool(
  "get_current_weather",
  {
    description: "Get the current weather for a city",
    inputSchema: z.object({
      city: z.string().trim().min(1),
    }),
  },
  async ({ city }) => {
    try {
      const weather = await getWeatherForCity(city);

      return {
        content: [
          {
            type: "text" as const,
            text: weather,
          },
        ],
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

  return server;
}

void serveStdio(createServer);
console.error("Weather MCP server started");
