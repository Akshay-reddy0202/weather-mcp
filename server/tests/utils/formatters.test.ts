import { describe, it, expect } from "vitest";
import {
  formatCurrentWeather,
  formatForecast,
  formatCitySearch,
} from "../../src/utils/formatters.js";

describe("formatCurrentWeather", () => {
  const baseWeather = {
    city: "London",
    country: "United Kingdom",
    condition: "Partly cloudy",
    weatherCode: 2,
    isDay: true,
    temperature: 15.2,
    feelsLike: 14.1,
    humidity: 72,
    cloudCover: 40,
    precipitation: 0,
    rain: 0,
    showers: 0,
    snowfall: 0,
    windSpeed: 11.4,
    windDirection: 210,
    windGusts: 19.8,
    pressureMsl: 1016.2,
    surfacePressure: 1013.4,
  };

  it("formats daytime weather with units", () => {
    const text = formatCurrentWeather(baseWeather);

    expect(text).toContain("Weather in London, United Kingdom");
    expect(text).toContain("Condition: Partly cloudy");
    expect(text).toContain("Time: Day");
    expect(text).toContain("Temperature: 15.2°C");
    expect(text).toContain("Feels like: 14.1°C");
    expect(text).toContain("Humidity: 72%");
    expect(text).toContain("Wind speed: 11.4 km/h");
    expect(text).toContain("Wind direction: 210°");
    expect(text).toContain("Wind gusts: 19.8 km/h");
    expect(text).toContain("Cloud cover: 40%");
    expect(text).toContain("Rain: 0 mm");
    expect(text).toContain("Showers: 0 mm");
    expect(text).toContain("Snowfall: 0 cm");
    expect(text).toContain("Atmospheric pressure: 1016.2 hPa");
    expect(text).toContain("Surface pressure: 1013.4 hPa");
  });

  it("formats nighttime weather when isDay is false", () => {
    const text = formatCurrentWeather({ ...baseWeather, isDay: false });
    expect(text).toContain("Time: Night");
  });
});

describe("formatForecast", () => {
  it("formats multi-day forecast entries", () => {
    const text = formatForecast({
      city: "Tokyo",
      country: "Japan",
      forecast: [
        {
          date: "2026-12-01",
          condition: "Clear sky",
          weatherCode: 0,
          temperatureMax: 16,
          temperatureMin: 8,
          precipitation: 0,
          precipitationProbability: 10,
          windSpeedMax: 12,
          sunrise: "2026-12-01T06:32",
          sunset: "2026-12-01T16:28",
        },
        {
          date: "2026-12-02",
          condition: "Light rain",
          weatherCode: 61,
          temperatureMax: 13,
          temperatureMin: 7,
          precipitation: 4.5,
          precipitationProbability: 80,
          windSpeedMax: 22,
          sunrise: "2026-12-02T06:33",
          sunset: "2026-12-02T16:28",
        },
      ],
    });

    expect(text).toContain("Weather forecast for Tokyo, Japan");
    expect(text).toContain("2026-12-01 - Clear sky");
    expect(text).toContain("Temperature: 8°C to 16°C");
    expect(text).toContain("2026-12-02 - Light rain");
    expect(text).toContain("Precipitation: 4.5 mm (80% probability)");
    expect(text).toContain("Maximum wind speed: 22 km/h");
    expect(text).toContain("Sunrise: 2026-12-02T06:33");
    expect(text).toContain("Sunset: 2026-12-02T16:28");
  });

  it("handles an empty forecast list", () => {
    const text = formatForecast({
      city: "Tokyo",
      country: "Japan",
      forecast: [],
    });
    expect(text).toBe("Weather forecast for Tokyo, Japan");
  });
});

describe("formatCitySearch", () => {
  it("formats matching cities and falls back to 'Not available' for missing optional fields", () => {
    const text = formatCitySearch(
      {
        results: [
          {
            name: "Paris",
            country: "France",
            admin1: "Île-de-France",
            latitude: 48.85341,
            longitude: 2.3488,
            timezone: "Europe/Paris",
            population: 2138551,
          },
          {
            name: "Paris",
            country: "United States",
            latitude: 33.66094,
            longitude: -95.55551,
          },
        ],
      },
      "Paris",
    );

    expect(text).toContain("Found 2 matching locations:");
    expect(text).toContain("1. Paris");
    expect(text).toContain("Region: Île-de-France");
    expect(text).toContain("2. Paris");
    expect(text).toContain("Region: Not available");
    expect(text).toContain("Timezone: Not available");
    expect(text).toContain("Population: Not available");
  });

  it("returns a not-found message when results are empty", () => {
    const text = formatCitySearch({ results: [] }, "Atlantis");
    expect(text).toBe('No locations found for "Atlantis".');
  });
});
