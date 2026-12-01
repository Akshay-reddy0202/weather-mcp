import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import type { Content } from "@google/genai";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { askWeatherAgent } from "./llm/gemini.agent.js";

function printHelp(): void {
  console.log(
    [
      "",
      "Commands:",
      "  /analyze <city> [days]  Run the analyze_weather MCP prompt (default: 3 days)",
      "  /city <city>            Read weather://cities/{city} resource & add to chat context",
      "  /codes                  Read weather://weather-codes resource",
      "  /help                   Show this help",
      "  exit | quit             Exit chat",
      "",
    ].join("\n"),
  );
}

async function readTextResource(client: Client, uri: string): Promise<string> {
  const result = await client.readResource({ uri });
  return result.contents
    .filter((item): item is { uri: string; text: string } => "text" in item)
    .map((item) => item.text)
    .join("\n");
}

async function askWithStreaming(
  client: Client,
  question: string,
  history?: Content[], 
): Promise<void> {
  let printedHeader = false;

  const answer = await askWeatherAgent(client, question, history, (chunk) => {
    if (!printedHeader) {
      output.write("\nGemini: ");
      printedHeader = true;
    }
    output.write(chunk);
  });

  if (printedHeader) {
    output.write("\n\n");
  } else {
    console.log(`\nGemini: ${answer}\n`);
  }
}

async function handleSlashCommand(
  client: Client,
  rawInput: string,
  history: Content[],
): Promise<boolean> {
  if (!rawInput.startsWith("/")) {
    return false;
  }

  const [command, ...rest] = rawInput.split(/\s+/);

  if (command === "/help") {
    printHelp();
    return true;
  }

  if (command === "/codes") {
    const text = await readTextResource(client, "weather://weather-codes");
    console.log(`\nWMO Weather Codes:\n${text}\n`);
    return true;
  }

  if (command === "/city") {
    const city = rest.join(" ").trim();
    if (!city) {
      console.error("\nUsage: /city <city>\n");
      return true;
    }

    const text = await readTextResource(
      client,
      `weather://cities/${encodeURIComponent(city)}`,
    );
    console.log(`\nCity Resource (${city}):\n${text}\n`);

    history.push({
      role: "user",
      parts: [{ text: `Reference location info for ${city}:\n${text}` }],
    });
    history.push({
      role: "model",
      parts: [{ text: `Got it, I have the location details for ${city}.` }],
    });
    return true;
  }

  if (command === "/analyze") {
    if (rest.length === 0) {
      console.error("\nUsage: /analyze <city> [days]\n");
      return true;
    }

    const lastArg = rest[rest.length - 1];
    const hasDays = /^\d+$/.test(lastArg) && rest.length > 1;
    const days = hasDays ? lastArg : "3";
    const city = (hasDays ? rest.slice(0, -1) : rest).join(" ").trim();

    const promptResult = await client.getPrompt({
      name: "analyze_weather",
      arguments: { city, forecast_days: days },
    });

    const promptText = promptResult.messages
      .map((msg) =>
        msg.content.type === "text" ? msg.content.text : "[Unsupported content]",
      )
      .join("\n\n");

    console.log(`\n→ Running MCP prompt "analyze_weather" for ${city} (${days} days)...`);
    await askWithStreaming(client, promptText, history);
    return true;
  }

  console.error(`\nUnknown command "${command}". Type /help for options.\n`);
  return true;
}

const initialQuestion = process.argv.slice(2).join(" ").trim();

const client = new Client({
  name: "weather-mcp-llm-client",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://127.0.0.1:3000/mcp"),
);

const rl = initialQuestion ? undefined : createInterface({ input, output });

try {
  console.log("Connecting to MCP server...");
  await client.connect(transport);

  if (initialQuestion) {
    console.log("Connected! Asking Gemini...");
    await askWithStreaming(client, initialQuestion);
  } else {
    console.log(
      'Connected! Ask anything about the weather (type "/help" for commands, "exit" to quit).\n',
    );
    const history: Content[] = [];

    while (true) {
      const userInput = (await rl!.question("You: ")).trim();

      if (!userInput) continue;
      if (userInput.toLowerCase() === "exit" || userInput.toLowerCase() === "quit") {
        break;
      }

      try {
        const handled = await handleSlashCommand(client, userInput, history);
        if (handled) continue;

        await askWithStreaming(client, userInput, history);
      } catch (error) {
        console.error(
          "\nError:",
          error instanceof Error ? error.message : error,
          "\n",
        );
      }
    }
  }
} catch (error) {
  console.error("Failed:", error);
  process.exitCode = 1;
} finally {
  rl?.close();
  await client.close();
}
