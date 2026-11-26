import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new Client({
  name: "weather-mcp-client",
  version: "1.0.0",
});

const transport = new StdioClientTransport({
  command: "node",
  args: ["../server/dist/index.js"],
});

async function main() {
  try {
    await client.connect(transport);
    console.log("Connected to Weather MCP server!");

    console.log("Server information:", client.getServerVersion());

    const { tools } = await client.listTools();
    for (const tool of tools) {
      console.log("Tool name:", tool.name);
      console.log("Description:", tool.description);
      console.log("Input schema:", tool.inputSchema);
    }

    const city = process.argv[2];
    if (!city) {
      console.error("Please provide a city name.");
      return;
    }
    const result = await client.callTool({
      name: "get_current_weather",
      arguments: {
        city: city,
      },
    });
    console.log("Weather result:", result.content);
  } catch (error) {
    console.error("Connection failed:", error);
  } finally {
    await client.close();
  }
}

void main();
