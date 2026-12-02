import type { Content, FunctionCall, Part } from "@google/genai";
import type { CallToolResult, Client } from "@modelcontextprotocol/client";
import gemini from "./gemini.client.js";
import { convertMcpToolsToGemini } from "./gemini.tools.js";

const DEFAULT_MODEL = "gemini-2.5-flash-lite";
const MAX_TOOL_ROUNDS = 5;

function isRateLimitError(error: unknown): boolean {
  if (typeof error === "object" && error !== null) {
    if ("status" in error && (error as { status?: unknown }).status === 429) {
      return true;
    }
  }
  if (error instanceof Error) {
    return (
      error.message.includes("429") ||
      error.message.includes("RESOURCE_EXHAUSTED")
    );
  }
  return false;
}

function formatMcpContent(content: CallToolResult["content"]): string {
  return content
    .map((item) => {
      if (item.type === "text") {
        return item.text;
      }
      if (item.type === "resource") {
        return "text" in item.resource
          ? item.resource.text
          : `[Resource: ${item.resource.uri}]`;
      }
      if (item.type === "resource_link") {
        return `[Resource link: ${item.uri}]`;
      }
      if (item.type === "image" || item.type === "audio") {
        return `[${item.type}: ${item.mimeType}]`;
      }
      return `[Unsupported content]`;
    })
    .join("\n");
}

export async function askWeatherAgent(
  mcpClient: Client,
  userQuestion: string,
  contents: Content[] = [],
  onTextChunk?: (chunk: string) => void,
): Promise<string> {
  const { tools } = await mcpClient.listTools();
  const allowedToolNames = new Set(tools.map((tool) => tool.name));
  const functionDeclarations = convertMcpToolsToGemini(tools);

  const startLength = contents.length;
  contents.push({
    role: "user",
    parts: [{ text: userQuestion }],
  });

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const stream = await gemini.models.generateContentStream({
        model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
        contents,
        config: {
          systemInstruction:
            "You are a helpful weather assistant. Always use the provided weather tools to answer questions accurately.",
          tools:
            functionDeclarations.length > 0
              ? [{ functionDeclarations }]
              : undefined,
        },
      });

      const modelParts: Part[] = [];
      const functionCalls: FunctionCall[] = [];
      let fullText = "";

      for await (const chunk of stream) {
        const chunkParts = chunk.candidates?.[0]?.content?.parts;
        if (chunkParts) {
          modelParts.push(...chunkParts);
        }

        if (chunk.functionCalls) {
          functionCalls.push(...chunk.functionCalls);
        }

        if (chunk.text) {
          fullText += chunk.text;
          onTextChunk?.(chunk.text);
        }
      }

      if (modelParts.length > 0) {
        contents.push({
          role: "model",
          parts: modelParts,
        });
      }

      if (functionCalls.length === 0) {
        return fullText || "No response generated.";
      }

      const responseParts: Part[] = [];

      for (const call of functionCalls) {
        if (!call.name) {
          throw new Error(
            "Model returned a malformed function call without a tool name.",
          );
        }

        if (!allowedToolNames.has(call.name)) {
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                error: `Tool "${call.name}" is not available on this MCP server.`,
              },
            },
          });
          continue;
        }

        console.log(`→ Calling MCP tool: ${call.name}`, call.args);

        const toolResult = await mcpClient.callTool({
          name: call.name,
          arguments: (call.args as Record<string, unknown>) ?? {},
        });

        const formattedOutput = formatMcpContent(toolResult.content);

        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: toolResult.isError
              ? { error: formattedOutput || "Tool execution failed" }
              : { output: toolResult.structuredContent ?? formattedOutput },
          },
        });
      }

      contents.push({
        role: "user",
        parts: responseParts,
      });
    }

    throw new Error(
      `Exceeded maximum tool-calling rounds (${MAX_TOOL_ROUNDS}) without a final response.`,
    );
  } catch (error) {
    contents.length = startLength;
    if (isRateLimitError(error)) {
      throw new Error(
        "Gemini API rate or daily quota limit reached (HTTP 429). Wait for quota reset or switch GEMINI_MODEL in client/.env.",
      );
    }
    throw error;
  }
}
