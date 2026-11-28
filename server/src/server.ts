import { McpServer } from "@modelcontextprotocol/server";
import { registerWeatherPrompts } from "./prompts/weather.prompts.js";
import { registerWeatherResources } from "./resources/weather.resources.js";
import { registerWeatherTools } from "./tools/weather.tools.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "weather-mcp-server",
    version: "1.0.0",
  });

  registerWeatherTools(server);
  registerWeatherResources(server);
  registerWeatherPrompts(server);
  return server;
}
