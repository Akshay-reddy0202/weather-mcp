import { describe, it, expect } from "vitest";
import type { Tool } from "@modelcontextprotocol/client";
import { convertMcpToolsToGemini } from "../../src/llm/gemini.tools.js";

describe("convertMcpToolsToGemini", () => {
  it("strips $schema and preserves name, description, and JSON schema properties", () => {
    const mcpTools: Tool[] = [
      {
        name: "get_current_weather",
        description: "Get the current weather for a city",
        inputSchema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            city: { type: "string", minLength: 1 },
          },
          required: ["city"],
        },
      },
    ];

    const declarations = convertMcpToolsToGemini(mcpTools);

    expect(declarations).toEqual([
      {
        name: "get_current_weather",
        description: "Get the current weather for a city",
        parametersJsonSchema: {
          type: "object",
          properties: {
            city: { type: "string", minLength: 1 },
          },
          required: ["city"],
        },
      },
    ]);
    expect(
      (declarations[0].parametersJsonSchema as Record<string, unknown>).$schema,
    ).toBeUndefined();
  });

  it("returns an empty array when given no tools", () => {
    expect(convertMcpToolsToGemini([])).toEqual([]);
  });
});
