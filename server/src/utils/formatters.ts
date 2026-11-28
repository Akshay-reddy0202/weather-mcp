import type {
  WeatherData,
  ForecastData,
  CitySearchData,
} from "../schemas/weather.schema.js";

export function formatCurrentWeather(weather: WeatherData): string {
  return [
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
  ]
    .join("\n")
    .trim();
}

export function formatForecast(forecastData: ForecastData): string {
  return [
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
}

export function formatCitySearch(
  citySearchData: CitySearchData,
  query: string,
): string {
  return citySearchData.results.length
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
}
