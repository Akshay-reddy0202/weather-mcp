import type { Tool } from "@modelcontextprotocol/client";
import type { FunctionDeclaration } from "@google/genai";

export function convertMcpToolsToGemini(tools: Tool[]): FunctionDeclaration[] {
  return tools.map((tool) => {
    const { $schema: _, ...parametersJsonSchema } = tool.inputSchema;

    return {
      name: tool.name,
      description: tool.description,
      parametersJsonSchema,
    };
  });
}
