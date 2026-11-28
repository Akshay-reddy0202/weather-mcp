import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export function registerWeatherPrompts(server: McpServer): void {
  server.registerPrompt(
    "analyze_weather",
    {
      title: "Weather Analysis",
      description:
        "Analyze weather conditions and provide recommendations for outdoor activites.",
      argsSchema: {
        city: z.string().min(1),
        forecast_days: z.string().min(1),
      },
    },
    ({ city, forecast_days }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Analyze the weather conditions for ${city} over the next ${forecast_days} days. 
          Explain:
          1. Expected temperature changes.
          2. Rainfall probability.
          3. Wind conditions.
          4. Whether the weather is suitale for outdoor activities.
          5. Recommendation for people planning outdoor activites.`,
          },
        },
      ],
    }),
  );
}
