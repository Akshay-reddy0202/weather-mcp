import { describe, it, expect } from "vitest";
import {
  citySchema,
  weatherOutputSchema,
  forecastOutputSchema,
  citySearchOutputSchema,
} from "../../src/schemas/weather.schema.js";

describe("citySchema", () => {
  it("accepts valid city names including Unicode and punctuation", () => {
    expect(citySchema.parse("London")).toBe("London");
    expect(citySchema.parse("São Paulo")).toBe("São Paulo");
    expect(citySchema.parse("Zürich")).toBe("Zürich");
    expect(citySchema.parse("St. John's")).toBe("St. John's");
    expect(citySchema.parse("London, UK")).toBe("London, UK");
  });

  it("trims leading and trailing whitespace", () => {
    expect(citySchema.parse("  Tokyo  ")).toBe("Tokyo");
  });

  it("rejects empty or whitespace-only strings", () => {
    expect(() => citySchema.parse("")).toThrow();
    expect(() => citySchema.parse("   ")).toThrow();
  });

  it("accepts boundary lengths of 1 and 100 characters", () => {
    expect(citySchema.parse("A")).toBe("A");
    expect(citySchema.parse("a".repeat(100))).toBe("a".repeat(100));
  });

  it("rejects names longer than 100 characters", () => {
    expect(() => citySchema.parse("a".repeat(101))).toThrow();
  });

  it("rejects digits and invalid symbols", () => {
    expect(() => citySchema.parse("London123")).toThrow(
      "City name contains invalid characters",
    );
    expect(() => citySchema.parse("<script>")).toThrow(
      "City name contains invalid characters",
    );
  });
});

describe("weatherOutputSchema", () => {
  it("validates a complete current weather payload", () => {
    const sample = {
      city: "London",
      country: "United Kingdom",
      condition: "Clear sky",
      weatherCode: 0,
      isDay: true,
      temperature: 18.5,
      feelsLike: 17.8,
      humidity: 60,
      cloudCover: 10,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      windSpeed: 12,
      windDirection: 180,
      windGusts: 20,
      pressureMsl: 1015,
      surfacePressure: 1012,
    };

    expect(weatherOutputSchema.parse(sample)).toEqual(sample);
  });

  it("rejects payloads with missing fields or wrong types", () => {
    expect(() =>
      weatherOutputSchema.parse({ city: "London", temperature: "18" }),
    ).toThrow();
  });
});

describe("forecastOutputSchema", () => {
  it("validates a forecast payload", () => {
    const sample = {
      city: "Tokyo",
      country: "Japan",
      forecast: [
        {
          date: "2026-12-01",
          condition: "Partly cloudy",
          weatherCode: 2,
          temperatureMax: 16,
          temperatureMin: 9,
          precipitation: 0.2,
          precipitationProbability: 20,
          windSpeedMax: 14,
          sunrise: "2026-12-01T06:32",
          sunset: "2026-12-01T16:28",
        },
      ],
    };

    expect(forecastOutputSchema.parse(sample)).toEqual(sample);
  });

  it("rejects forecast days missing required fields", () => {
    expect(() =>
      forecastOutputSchema.parse({
        city: "Tokyo",
        country: "Japan",
        forecast: [{ date: "2026-12-01" }],
      }),
    ).toThrow();
  });
});

describe("citySearchOutputSchema", () => {
  it("validates results with and without optional fields", () => {
    const sample = {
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
    };

    expect(citySearchOutputSchema.parse(sample)).toEqual(sample);
  });

  it("rejects results with missing required coordinates", () => {
    expect(() =>
      citySearchOutputSchema.parse({
        results: [{ name: "Paris", country: "France" }],
      }),
    ).toThrow();
  });
});
