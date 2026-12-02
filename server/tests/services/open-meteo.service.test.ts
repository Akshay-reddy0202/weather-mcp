import { describe, it, expect, vi, afterEach } from "vitest";
import {
  getLocationForCity,
  getWeatherForCity,
  getForecastForCity,
  searchCities,
} from "../../src/services/open-meteo.service.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getLocationForCity", () => {
  it("returns geocoded location data for a valid city", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        results: [
          {
            name: "São Paulo",
            country: "Brazil",
            latitude: -23.5475,
            longitude: -46.63611,
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const location = await getLocationForCity("São Paulo");

    expect(location).toEqual({
      name: "São Paulo",
      country: "Brazil",
      latitude: -23.5475,
      longitude: -46.63611,
    });
    expect(fetchMock.mock.calls[0][0]).toContain("name=S%C3%A3o%20Paulo");
  });

  it("throws when geocoding returns an invalid results field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ results: "bad-data" })),
    );

    await expect(getLocationForCity("London")).rejects.toThrow(
      "Unexpected response from geocoding API.",
    );
  });

  it("throws when no matching location is found", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({})));

    await expect(getLocationForCity("Atlantis")).rejects.toThrow(
      "No location found for Atlantis.",
    );
  });

  it("defaults country to 'Unknown' when geocoding omits country", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            {
              name: "Antarctica Station",
              latitude: -75,
              longitude: 0,
            },
          ],
        }),
      ),
    );

    const location = await getLocationForCity("Antarctica Station");
    expect(location.country).toBe("Unknown");
  });
});

describe("getWeatherForCity", () => {
  it("fetches location and maps current weather data", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          results: [
            {
              name: "London",
              country: "United Kingdom",
              latitude: 51.50853,
              longitude: -0.12574,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          current: {
            temperature_2m: 14.2,
            relative_humidity_2m: 78,
            apparent_temperature: 12.9,
            is_day: 1,
            precipitation: 0.2,
            rain: 0.2,
            showers: 0,
            snowfall: 0,
            weather_code: 61,
            cloud_cover: 85,
            pressure_msl: 1012.5,
            surface_pressure: 1009.8,
            wind_speed_10m: 15.1,
            wind_direction_10m: 230,
            wind_gusts_10m: 28.4,
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const weather = await getWeatherForCity("London");

    expect(weather).toEqual({
      city: "London",
      country: "United Kingdom",
      condition: "Slight rain",
      weatherCode: 61,
      isDay: true,
      temperature: 14.2,
      feelsLike: 12.9,
      humidity: 78,
      cloudCover: 85,
      precipitation: 0.2,
      rain: 0.2,
      showers: 0,
      snowfall: 0,
      windSpeed: 15.1,
      windDirection: 230,
      windGusts: 28.4,
      pressureMsl: 1012.5,
      surfacePressure: 1009.8,
    });
  });

  it("falls back to 'Unknown conditions' and isDay=false for unknown weather codes at night", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({
            results: [
              {
                name: "Tokyo",
                country: "Japan",
                latitude: 35.6895,
                longitude: 139.69171,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            current: {
              temperature_2m: 10,
              relative_humidity_2m: 50,
              apparent_temperature: 9,
              is_day: 0,
              precipitation: 0,
              rain: 0,
              showers: 0,
              snowfall: 0,
              weather_code: 999,
              cloud_cover: 0,
              pressure_msl: 1015,
              surface_pressure: 1011,
              wind_speed_10m: 5,
              wind_direction_10m: 90,
              wind_gusts_10m: 8,
            },
          }),
        ),
    );

    const weather = await getWeatherForCity("Tokyo");
    expect(weather.condition).toBe("Unknown conditions");
    expect(weather.isDay).toBe(false);
  });

  it("throws when weather API omits current object", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({
            results: [
              {
                name: "London",
                country: "United Kingdom",
                latitude: 51.5,
                longitude: -0.1,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(jsonResponse({})),
    );

    await expect(getWeatherForCity("London")).rejects.toThrow(
      "Unexpected response from the weather API.",
    );
  });
});

describe("getForecastForCity", () => {
  it("fetches location and maps daily forecast entries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          results: [
            {
              name: "Paris",
              country: "France",
              latitude: 48.85341,
              longitude: 2.3488,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          daily: {
            time: ["2026-12-01", "2026-12-02"],
            weather_code: [0, 999],
            temperature_2m_max: [12, 9],
            temperature_2m_min: [5, 3],
            precipitation_sum: [0, 3.4],
            precipitation_probability_max: [10, 75],
            wind_speed_10m_max: [14, 22],
            sunrise: ["2026-12-01T08:22", "2026-12-02T08:23"],
            sunset: ["2026-12-01T16:56", "2026-12-02T16:55"],
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const forecast = await getForecastForCity("Paris", 2);

    expect(fetchMock.mock.calls[1][0]).toContain("forecast_days=2");
    expect(forecast).toEqual({
      city: "Paris",
      country: "France",
      forecast: [
        {
          date: "2026-12-01",
          condition: "Clear sky",
          weatherCode: 0,
          temperatureMax: 12,
          temperatureMin: 5,
          precipitation: 0,
          precipitationProbability: 10,
          windSpeedMax: 14,
          sunrise: "2026-12-01T08:22",
          sunset: "2026-12-01T16:56",
        },
        {
          date: "2026-12-02",
          condition: "Unknown conditions",
          weatherCode: 999,
          temperatureMax: 9,
          temperatureMin: 3,
          precipitation: 3.4,
          precipitationProbability: 75,
          windSpeedMax: 22,
          sunrise: "2026-12-02T08:23",
          sunset: "2026-12-02T16:55",
        },
      ],
    });
  });

  it("throws when forecast API omits daily data", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({
            results: [
              {
                name: "Paris",
                country: "France",
                latitude: 48.85,
                longitude: 2.34,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(jsonResponse({ daily: {} })),
    );

    await expect(getForecastForCity("Paris", 3)).rejects.toThrow(
      "Unexpected response from the forecast API.",
    );
  });

  it("throws when forecast API returns mismatched daily array lengths", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({
            results: [
              {
                name: "Paris",
                country: "France",
                latitude: 48.85,
                longitude: 2.34,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            daily: {
              time: ["2026-12-01", "2026-12-02"],
              weather_code: [0],
              temperature_2m_max: [12, 9],
              temperature_2m_min: [5, 3],
              precipitation_sum: [0, 3.4],
              precipitation_probability_max: [10, 75],
              wind_speed_10m_max: [14, 22],
              sunrise: ["2026-12-01T08:22", "2026-12-02T08:23"],
              sunset: ["2026-12-01T16:56", "2026-12-02T16:55"],
            },
          }),
        ),
    );

    await expect(getForecastForCity("Paris", 2)).rejects.toThrow(
      "Unexpected response from the forecast API.",
    );
  });
});

describe("searchCities", () => {
  it("rejects queries shorter than 2 characters after trimming", async () => {
    await expect(searchCities(" a ")).rejects.toThrow(
      "Please provide at least 2 characters to search.",
    );
  });

  it("returns parsed city search results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            {
              name: "Mumbai",
              country: "India",
              admin1: "Maharashtra",
              latitude: 19.07283,
              longitude: 72.88261,
              timezone: "Asia/Kolkata",
              population: 12691836,
            },
          ],
        }),
      ),
    );

    const data = await searchCities("Mumbai");
    expect(data.results).toHaveLength(1);
    expect(data.results[0]).toMatchObject({
      name: "Mumbai",
      country: "India",
      admin1: "Maharashtra",
    });
  });

  it("returns empty results when API returns no results property", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({})));

    const data = await searchCities("NoSuchPlace");
    expect(data).toEqual({ results: [] });
  });

  it("throws when search API returns an invalid results field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ results: "bad-data" })),
    );

    await expect(searchCities("Mumbai")).rejects.toThrow(
      "Unexpected response from geocoding API.",
    );
  });
});
