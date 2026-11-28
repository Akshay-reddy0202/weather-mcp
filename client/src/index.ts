import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const client = new Client({
  name: "weather-mcp-client",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:3000/mcp"),
);

async function main() {
  const rl = readline.createInterface({
    input: stdin,
    output: stdout,
  });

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

    const resourceCity = (
      await rl.question("\nEnter a city for the City Information Resource: ")
    ).trim();

    if (!resourceCity) {
      console.error("Please provide a city name.");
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

    while (true) {
      console.log("\n========== AVAILABLE TOOLS ==========");
      for (const tool of toolsResponse.tools) {
        console.log(`- ${tool.name}: ${tool.description}`);
      }

      const toolName = (
        await rl.question("\nEnter tool name (or 'exit' to quit): ")
      ).trim();

      if (toolName.toLowerCase() === "exit") {
        break;
      }

      const availableTool = toolsResponse.tools.find(
        (tool) => tool.name === toolName,
      );

      if (!availableTool) {
        console.error(`Tool "${toolName}" is not available.`);
        continue;
      }
      const schema = availableTool.inputSchema;

      const properties = schema.properties ?? {};
      const requiredFields = schema.required ?? [];
      console.log("\n========== TOOL ARGUMENTS ==========");

      for (const [fieldName, fieldSchema] of Object.entries(properties)) {
        const isRequired = requiredFields.includes(fieldName);

        console.log(
          `${fieldName} (${isRequired ? "required" : "optional"})`,
          fieldSchema,
        );
      }

      const toolArguments: Record<string, unknown> = {};

      for (const [fieldName, fieldSchema] of Object.entries(properties)) {
        const isRequired = requiredFields.includes(fieldName);
        const schemaObj =
          typeof fieldSchema === "object" &&
          fieldSchema !== null &&
          !Array.isArray(fieldSchema)
            ? (fieldSchema as Record<string, unknown>)
            : {};

        const fieldType =
          typeof schemaObj.type === "string" ? schemaObj.type : "string";
        const defaultValue = schemaObj.default;
        const description =
          typeof schemaObj.description === "string"
            ? schemaObj.description
            : undefined;
        const enumValues = Array.isArray(schemaObj.enum)
          ? schemaObj.enum
          : undefined;
        const min =
          typeof schemaObj.minimum === "number" ? schemaObj.minimum : undefined;
        const max =
          typeof schemaObj.maximum === "number" ? schemaObj.maximum : undefined;

        if (description) {
          console.log(`\n${fieldName}: ${description}`);
        }
        if (enumValues) {
          console.log(`Allowed values: ${enumValues.join(", ")}`);
        }

        const requirement = isRequired ? "required" : "optional";
        const defaultText =
          defaultValue !== undefined ? `, default: ${defaultValue}` : "";

        while (true) {
          const answer = (
            await rl.question(
              `Enter ${fieldName} (${requirement}, ${fieldType}${defaultText}): `,
            )
          ).trim();

          if (!answer) {
            if (isRequired) {
              console.log(`${fieldName} is required. Please try again.`);
              continue;
            }
            break;
          }

          let value: unknown = answer;

          if (fieldType === "number" || fieldType === "integer") {
            const num = Number(answer);
            if (Number.isNaN(num)) {
              console.log(`${fieldName} must be a valid number.`);
              continue;
            }
            if (fieldType === "integer" && !Number.isInteger(num)) {
              console.log(`${fieldName} must be a whole number.`);
              continue;
            }
            if (min !== undefined && num < min) {
              console.log(`${fieldName} must be at least ${min}.`);
              continue;
            }
            if (max !== undefined && num > max) {
              console.log(`${fieldName} must be at most ${max}.`);
              continue;
            }
            value = num;
          } else if (fieldType === "boolean") {
            const lower = answer.toLowerCase();
            if (lower !== "true" && lower !== "false") {
              console.log(`${fieldName} must be "true" or "false".`);
              continue;
            }
            value = lower === "true";
          }

          if (enumValues && !enumValues.includes(value)) {
            console.log(
              `${fieldName} must be one of: ${enumValues.join(", ")}.`,
            );
            continue;
          }

          toolArguments[fieldName] = value;
          break;
        }
      }

      try {
        const result = await client.callTool({
          name: toolName,
          arguments: toolArguments,
        });

        if (result.isError) {
          console.error("\nTool execution failed:");

          for (const item of result.content) {
            if (item.type === "text") {
              console.error(item.text);
            }
          }
          continue;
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
        console.error("Tool request failed:", error);
      }
    }
  } catch (error) {
    console.error("Connection failed:", error);
  } finally {
    rl.close();
    await client.close();
  }
}

void main();
