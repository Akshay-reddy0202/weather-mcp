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

    const toolsResponse = await client.listTools();
    console.log("\nAvailable MCP Tools:");

    for (const tool of toolsResponse.tools) {
      console.log(`\nTool: ${tool.name}`);
      console.log(`Description: ${tool.description}`);
      console.log("Input Schema:", JSON.stringify(tool.inputSchema, null, 2));
    }

    const resourcesResponse = await client.listResources();

    console.log("\n Available MCP Resources");

    for (const resource of resourcesResponse.resources) {
      console.log(`\nResource: ${resource.name}`);
      console.log(`\nURI: ${resource.uri}`);
      console.log(`\ndescription: ${resource.description}`);
      console.log(`\nMIME Type: ${resource.mimeType}`);
    }

    const resourceData = await client.readResource({
      uri: "weather://weather-codes",
    });

    console.log("\nWeather Codes Resource Contents:");

    for (const content of resourceData.contents) {
      if ("text" in content) {
        console.log(content.text);
      }
    }

    const templatesResponse = await client.listResourceTemplates();

    console.log("\nAvailable Resource Templates:");

    for (const template of templatesResponse.resourceTemplates) {
      console.log(`\nName: ${template.name}`);
      console.log(`URI Template: ${template.uriTemplate}`);
      console.log(`Description: ${template.description}`);
      console.log(`MIME Type: ${template.mimeType}`);
    }

    const resourceCity = process.argv[4];

    if (!resourceCity) {
      console.error("Please provide a city name for the Resource.");
      return;
    }

    const cityResourceData = await client.readResource({
      uri: `weather://cities/${encodeURIComponent(resourceCity)}`,
    });

    console.log("\nCity Information Resource:");

    for (const content of cityResourceData.contents) {
      if ("text" in content) {
        console.log(content.text);
      }
    }

    const promptsResponse = await client.listPrompts();

    console.log("\nAvailable MCP Prompts:");

    for (const prompt of promptsResponse.prompts) {
      console.log(`\nName: ${prompt.name}`);
      console.log(`Title: ${prompt.title}`);
      console.log(`Description: ${prompt.description}`);

      console.log("Arguments:");

      for (const argument of prompt.arguments ?? []) {
        console.log(
          `- ${argument.name}: ${argument.description ?? "No description"}`,
        );

        console.log(`  Required: ${argument.required ?? false}`);
      }
    }

    const promptResult = await client.getPrompt({
      name: "analyze_weather",
      arguments: {
        city: resourceCity,
        forecast_days: "3",
      },
    });

    console.log("\n Retrieved Prompt:");
    for (const message of promptResult.messages) {
      if (message.content.type === "text") {
        console.log(message.content.text);
      }
    }

    const toolName = process.argv[2];
    const rawArguments = process.argv[3];
    if (!toolName || !rawArguments) {
      console.error(
        "Usage: npm start -- <tool-name> '<arguments-json>' <resource-city>'",
      );
      return;
    }

    const availableTool = toolsResponse.tools.find(
      (tool) => tool.name === toolName,
    );

    if (!availableTool) {
      console.error(`Tool "${toolName}" is not available.`);
      return;
    }
    let toolArguments: Record<string, unknown>;
    try {
      const parsedArguments: unknown = JSON.parse(rawArguments);

      if (
        typeof parsedArguments !== "object" ||
        parsedArguments === null ||
        Array.isArray(parsedArguments)
      ) {
        throw new Error("Arguments must be a JSON object.");
      }

      toolArguments = parsedArguments as Record<string, unknown>;
    } catch (error) {
      console.error(
        error instanceof Error ? error.message : "Invalid JSON arguments.",
      );
      return;
    }

    const result = await client.callTool({
      name: toolName,
      arguments: toolArguments,
    });

    if (result.isError) {
      console.error("Weather tool failed:");

      for (const item of result.content) {
        if (item.type === "text") {
          console.error(item.text);
        }
      }
      return;
    }

    console.log("\n========== TEXT RESPONSE ==========\n");
    for (const item of result.content) {
      if (item.type === "text") {
        console.log(item.text);
      }
    }
    console.log("\n========== STRUCTURED RESPONSE ==========\n");
    console.log(JSON.stringify(result.structuredContent, null, 2));
  } catch (error) {
    console.error("Connection failed:", error);
  } finally {
    await client.close();
  }
}

void main();
