import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Content } from "@google/genai";
import type { Client } from "@modelcontextprotocol/client";

const generateContentStreamMock = vi.fn();

vi.mock("../../src/llm/gemini.client.js", () => ({
  default: {
    models: {
      generateContentStream: generateContentStreamMock,
    },
  },
}));

const { askWeatherAgent } = await import("../../src/llm/gemini.agent.js");

function makeStream(chunks: Array<Record<string, unknown>>) {
  return (async function* () {
    for (const chunk of chunks) {
      yield chunk;
    }
  })();
}

function createMockMcpClient(
  callToolImpl = vi.fn().mockResolvedValue({
    content: [{ type: "text", text: "Weather in London: 15°C" }],
    structuredContent: { city: "London", temperature: 15 },
  }),
) {
  const listTools = vi.fn().mockResolvedValue({
    tools: [
      {
        name: "get_current_weather",
        description: "Get current weather",
        inputSchema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: { city: { type: "string" } },
          required: ["city"],
        },
      },
    ],
  });

  return {
    client: { listTools, callTool: callToolImpl } as unknown as Client,
    listTools,
    callTool: callToolImpl,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("askWeatherAgent", () => {
  it("streams text chunks directly when Gemini makes no tool calls", async () => {
    generateContentStreamMock.mockResolvedValueOnce(
      makeStream([
        {
          text: "Hello ",
          candidates: [{ content: { parts: [{ text: "Hello " }] } }],
        },
        {
          text: "world!",
          candidates: [{ content: { parts: [{ text: "world!" }] } }],
        },
      ]),
    );

    const { client } = createMockMcpClient();
    const history: Content[] = [];
    const chunks: string[] = [];

    const answer = await askWeatherAgent(client, "Hi", history, (c) =>
      chunks.push(c),
    );

    expect(answer).toBe("Hello world!");
    expect(chunks).toEqual(["Hello ", "world!"]);
    expect(history).toHaveLength(2);
    expect(history[0].role).toBe("user");
    expect(history[1].role).toBe("model");
  });

  it("executes an allowed MCP tool call and feeds structuredContent back to Gemini", async () => {
    const call = {
      id: "call-1",
      name: "get_current_weather",
      args: { city: "London" },
    };

    generateContentStreamMock
      .mockResolvedValueOnce(
        makeStream([
          {
            functionCalls: [call],
            candidates: [{ content: { parts: [{ functionCall: call }] } }],
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeStream([
          {
            text: "It is 15°C in London.",
            candidates: [
              { content: { parts: [{ text: "It is 15°C in London." }] } },
            ],
          },
        ]),
      );

    const { client, callTool } = createMockMcpClient();
    const history: Content[] = [];

    const answer = await askWeatherAgent(
      client,
      "Weather in London?",
      history,
    );

    expect(answer).toBe("It is 15°C in London.");
    expect(callTool).toHaveBeenCalledWith({
      name: "get_current_weather",
      arguments: { city: "London" },
    });

    const toolResponseTurn = history[2];
    expect(toolResponseTurn.role).toBe("user");
    expect(toolResponseTurn.parts?.[0]).toEqual({
      functionResponse: {
        id: "call-1",
        name: "get_current_weather",
        response: { output: { city: "London", temperature: 15 } },
      },
    });
  });

  it("blocks unlisted tool names via allowlist without calling mcpClient.callTool", async () => {
    const badCall = {
      id: "call-bad",
      name: "delete_everything",
      args: {},
    };

    generateContentStreamMock
      .mockResolvedValueOnce(
        makeStream([
          {
            functionCalls: [badCall],
            candidates: [{ content: { parts: [{ functionCall: badCall }] } }],
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeStream([
          {
            text: "Sorry, I cannot run that tool.",
            candidates: [
              { content: { parts: [{ text: "Sorry, I cannot run that tool." }] } },
            ],
          },
        ]),
      );

    const { client, callTool } = createMockMcpClient();
    const history: Content[] = [];

    const answer = await askWeatherAgent(client, "Do something else", history);

    expect(callTool).not.toHaveBeenCalled();
    expect(answer).toBe("Sorry, I cannot run that tool.");
    expect(history[2].parts?.[0]).toEqual({
      functionResponse: {
        id: "call-bad",
        name: "delete_everything",
        response: {
          error: 'Tool "delete_everything" is not available on this MCP server.',
        },
      },
    });
  });

  it("passes tool errors back to Gemini when result.isError is true", async () => {
    const call = {
      id: "call-err",
      name: "get_current_weather",
      args: { city: "Atlantis" },
    };

    generateContentStreamMock
      .mockResolvedValueOnce(
        makeStream([
          {
            functionCalls: [call],
            candidates: [{ content: { parts: [{ functionCall: call }] } }],
          },
        ]),
      )
      .mockResolvedValueOnce(
        makeStream([
          {
            text: "Could not find Atlantis.",
            candidates: [
              { content: { parts: [{ text: "Could not find Atlantis." }] } },
            ],
          },
        ]),
      );

    const callToolMock = vi.fn().mockResolvedValue({
      isError: true,
      content: [{ type: "text", text: "No location found for Atlantis." }],
    });
    const { client } = createMockMcpClient(callToolMock);
    const history: Content[] = [];

    const answer = await askWeatherAgent(client, "Weather in Atlantis?", history);

    expect(answer).toBe("Could not find Atlantis.");
    expect(history[2].parts?.[0]).toEqual({
      functionResponse: {
        id: "call-err",
        name: "get_current_weather",
        response: { error: "No location found for Atlantis." },
      },
    });
  });

  it("throws when MAX_TOOL_ROUNDS is exceeded", async () => {
    const call = {
      id: "call-loop",
      name: "get_current_weather",
      args: { city: "London" },
    };

    generateContentStreamMock.mockImplementation(() =>
      Promise.resolve(
        makeStream([
          {
            functionCalls: [call],
            candidates: [{ content: { parts: [{ functionCall: call }] } }],
          },
        ]),
      ),
    );

    const { client, callTool } = createMockMcpClient();

    await expect(askWeatherAgent(client, "Loop forever")).rejects.toThrow(
      "Exceeded maximum tool-calling rounds (5) without a final response.",
    );
    expect(callTool).toHaveBeenCalledTimes(5);
  });

  it("rolls back history when a turn fails", async () => {
    generateContentStreamMock.mockRejectedValueOnce(new Error("Network error"));

    const { client } = createMockMcpClient();
    const history: Content[] = [
      { role: "user", parts: [{ text: "Previous question" }] },
      { role: "model", parts: [{ text: "Previous answer" }] },
    ];

    await expect(
      askWeatherAgent(client, "New question", history),
    ).rejects.toThrow("Network error");

    expect(history).toHaveLength(2);
  });

  it("throws a friendly message on 429 rate-limit errors", async () => {
    const rateLimitError = Object.assign(new Error("429 RESOURCE_EXHAUSTED"), {
      status: 429,
    });
    generateContentStreamMock.mockRejectedValueOnce(rateLimitError);

    const { client } = createMockMcpClient();
    const history: Content[] = [];

    await expect(
      askWeatherAgent(client, "Weather?", history),
    ).rejects.toThrow(
      "Gemini API rate or daily quota limit reached (HTTP 429).",
    );
    expect(history).toHaveLength(0);
  });

  it("omits tools config when MCP server exposes no tools", async () => {
    generateContentStreamMock.mockResolvedValueOnce(
      makeStream([
        {
          text: "No tools available.",
          candidates: [
            { content: { parts: [{ text: "No tools available." }] } },
          ],
        },
      ]),
    );

    const emptyClient = {
      listTools: vi.fn().mockResolvedValue({ tools: [] }),
      callTool: vi.fn(),
    } as unknown as Client;

    const answer = await askWeatherAgent(emptyClient, "Hi");

    expect(answer).toBe("No tools available.");
    expect(generateContentStreamMock).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ tools: undefined }),
      }),
    );
  });
});
