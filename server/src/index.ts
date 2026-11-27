import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

const WEATHER_DESCRIPTIONS: Record<number, string> = {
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

  71: "Slight snowfall",
  73: "Moderate snowfall",
  75: "Heavy snowfall",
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

const citySchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z\s\-'.]+$/, "City name contains invalid characters");

async function fetchWithInput(
  url: string,
  timeoutMS = 5000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMS);

  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Weather service request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function ensureOkResponse(response: Response, action: string): void {
  if (response.ok) return;

  if (response.status === 429) {
    throw new Error("Rate limit exceeded. Please try again in a moment.");
  }

  if (response.status >= 500) {
    throw new Error(
      "Weather service is currently unavailable. Try again later.",
    );
  }

  throw new Error(`${action} failed (HTTP ${response.status}).`);
}

const weatherOutputSchema = z.object({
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

type WeatherData = z.infer<typeof weatherOutputSchema>;

const forecastOutputSchema = z.object({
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

type ForecastData = z.infer<typeof forecastOutputSchema>;

type LocationData = {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
};

const citySearchOutputSchema = z.object({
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

type CitySearchData = z.infer<typeof citySearchOutputSchema>;

async function getLocationForCity(city: string): Promise<LocationData> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

  const geoResponse = await fetchWithInput(geoUrl);

  ensureOkResponse(geoResponse, "Location lookup");
  const geoData = await geoResponse.json();

  if (geoData.results !== undefined && !Array.isArray(geoData.results)) {
    throw new Error("Unexpected response from geocoding API.");
  }

  const place = geoData.results?.[0];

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

async function getWeatherForCity(city: string): Promise<WeatherData> {
  const place = await getLocationForCity(city);
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=auto`;

  const weatherResponse = await fetchWithInput(weatherUrl);

  ensureOkResponse(weatherResponse, "Weather lookup");

  const weatherData = await weatherResponse.json();
  if (!weatherData.current || typeof weatherData.current !== "object") {
    throw new Error("Unexpected response from the weather API.");
  }

  const current = weatherData.current;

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

async function getForecastForCity(
  city: string,
  days: number,
): Promise<ForecastData> {
  const place = await getLocationForCity(city);

  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&forecast_days=${days}&timezone=auto`;

  const forecastResponse = await fetchWithInput(forecastUrl);

  ensureOkResponse(forecastResponse, "Weather forecast lookup");

  const forecastData = await forecastResponse.json();

  if (
    !forecastData.daily ||
    typeof forecastData.daily !== "object" ||
    !Array.isArray(forecastData.daily.time)
  ) {
    throw new Error("Unexpected response from the forecast API.");
  }

  const daily = forecastData.daily;

  const forecast = daily.time.map((date: string, index: number) => {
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

async function searchCities(query: string): Promise<CitySearchData> {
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

  const data = await response.json();

  const results = Array.isArray(data.results) ? data.results : [];

  const citySearchResult = {
    results: results.map((location: any) => ({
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
        city: citySchema,
      }),
      outputSchema: weatherOutputSchema,
    },
    async ({ city }) => {
      try {
        const weather = await getWeatherForCity(city);

        const weatherText = [
          `Weather in ${weather.city}, ${weather.country}`,
          "",
          `Condition: ${weather.condition}`,
          `Time: ${weather.isDay ? "Day" : "Night"}`,
          "",
          `Temperature: ${weather.temperature}°C`,
          `Feels like: ${weather.feelsLike}°C`,
          `Humidity: ${weather.humidity}%`,
          "",
          `Cloud cover: ${weather.cloudCover}%`,
          `Precipitation: ${weather.precipitation} mm`,
          `Rain: ${weather.rain} mm`,
          `Showers: ${weather.showers} mm`,
          `Snowfall: ${weather.snowfall} cm`,
          "",
          `Wind speed: ${weather.windSpeed} km/h`,
          `Wind direction: ${weather.windDirection}°`,
          `Wind gusts: ${weather.windGusts} km/h`,
          "",
          `Atmospheric pressure: ${weather.pressureMsl} hPa`,
          `Surface pressure: ${weather.surfacePressure} hPa`,
        ].join("\n");
        return {
          content: [
            {
              type: "text" as const,
              text: weatherText,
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
        city: citySchema,
        days: z.number().int().min(1).max(7).default(3),
      }),
      outputSchema: forecastOutputSchema,
    },
    async ({ city, days }) => {
      try {
        const forecastData = await getForecastForCity(city, days);

        const forecastText = [
          `Weather forecast for ${forecastData.city}, ${forecastData.country}`,
          "",
          ...forecastData.forecast.flatMap((day) => [
            `${day.date} - ${day.condition}`,
            `Temperature: ${day.temperatureMin}°C to ${day.temperatureMax}°C`,
            `Precipitation: ${day.precipitation} mm (${day.precipitationProbability}% probability)`,
            `Maximum wind speed: ${day.windSpeedMax} km/h`,
            `Sunrise: ${day.sunrise}`,
            `Sunset: ${day.sunset}`,
            "",
          ]),
        ]
          .join("\n")
          .trim();

        return {
          content: [{ type: "text" as const, text: forecastText }],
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
        query: z.string().trim().min(2).max(100),
      }),
      outputSchema: citySearchOutputSchema,
    },
    async ({ query }) => {
      try {
        const citySearchData = await searchCities(query);
        const searchText = citySearchData.results.length
          ? [
              `Found ${citySearchData.results.length} matching locations:`,
              "",
              ...citySearchData.results.flatMap((location, index) => [
                `${index + 1}. ${location.name}`,
                `Country: ${location.country}`,
                `Region: ${location.admin1 ?? "Not available"}`,
                `Coordinates: ${location.latitude}, ${location.longitude}`,
                `Timezone: ${location.timezone ?? "Not available"}`,
                `Population: ${location.population ?? "Not available"}`,
                "",
              ]),
            ]
              .join("\n")
              .trim()
          : `No locations found for "${query}".`;

        return {
          content: [
            {
              type: "text" as const,
              text: searchText,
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
  return server;
}

void serveStdio(createServer);
console.error("Weather MCP server started");
