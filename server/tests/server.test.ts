import { describe, it, expect, vi, afterEach } from "vitest";
import {
  InMemoryTransport,
  LATEST_PROTOCOL_VERSION,
  isJSONRPCErrorResponse,
  isJSONRPCResultResponse,
  type JSONRPCMessage,
} from "@modelcontextprotocol/server";
import { createServer } from "../src/server.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function setupTestServer() {
  const mcpServer = createServer();
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();

  const pending = new Map<
    number,
    { resolve: (value: any) => void; reject: (reason?: unknown) => void }
  >();
  let nextId = 1;

  clientTransport.onmessage = (message: JSONRPCMessage) => {
    if ("id" in message && typeof message.id === "number") {
      const handler = pending.get(message.id);
      if (!handler) return;
      pending.delete(message.id);

      if (isJSONRPCErrorResponse(message)) {
        handler.reject(new Error(message.error.message));
      } else if (isJSONRPCResultResponse(message)) {
        handler.resolve(message.result);
      }
    }
  };

  await mcpServer.connect(serverTransport);
  await clientTransport.start();

  async function request(method: string, params?: Record<string, unknown>) {
    const id = nextId++;
    const resultPromise = new Promise<any>((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });

    await clientTransport.send({
      jsonrpc: "2.0",
      id,
      method,
      params,
    });

    return resultPromise;
  }

  await request("initialize", {
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "test-client", version: "1.0.0" },
  });

  await clientTransport.send({
    jsonrpc: "2.0",
    method: "notifications/initialized",
  });

  return {
    request,
    close: async () => {
      await clientTransport.close();
      await mcpServer.close();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Weather MCP server", () => {
  it("lists all registered tools, resources, resource templates, and prompts", async () => {
    const ctx = await setupTestServer();
    try {
      const toolsResult = await ctx.request("tools/list");
      expect(toolsResult.tools.map((t: any) => t.name)).toEqual([
        "get_current_weather",
        "get_weather_forecast",
        "search_city",
      ]);

      const resourcesResult = await ctx.request("resources/list");
      expect(resourcesResult.resources.map((r: any) => r.uri)).toEqual([
        "weather://weather-codes",
      ]);

      const templatesResult = await ctx.request("resources/templates/list");
      expect(
        templatesResult.resourceTemplates.map((t: any) => t.uriTemplate),
      ).toEqual(["weather://cities/{city}"]);

      const promptsResult = await ctx.request("prompts/list");
      expect(promptsResult.prompts.map((p: any) => p.name)).toEqual([
        "analyze_weather",
      ]);
    } finally {
      await ctx.close();
    }
  });

  it("reads the weather-codes static resource and city-information template", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            {
              name: "London",
              country: "United Kingdom",
              latitude: 51.50853,
              longitude: -0.12574,
            },
          ],
        }),
      ),
    );

    const ctx = await setupTestServer();
    try {
      const codes = await ctx.request("resources/read", {
        uri: "weather://weather-codes",
      });
      expect(JSON.parse(codes.contents[0].text)["0"]).toBe("Clear sky");

      const cityInfo = await ctx.request("resources/read", {
        uri: "weather://cities/London",
      });
      expect(JSON.parse(cityInfo.contents[0].text)).toEqual({
        name: "London",
        country: "United Kingdom",
        latitude: 51.50853,
        longitude: -0.12574,
      });

      await expect(
        ctx.request("resources/read", {
          uri: "weather://cities/Invalid123",
        }),
      ).rejects.toThrow("Invalid city name:");
    } finally {
      await ctx.close();
    }
  });

  it("renders the analyze_weather prompt with arguments", async () => {
    const ctx = await setupTestServer();
    try {
      const prompt = await ctx.request("prompts/get", {
        name: "analyze_weather",
        arguments: { city: "Tokyo", forecast_days: "5" },
      });

      expect(prompt.messages).toHaveLength(1);
      expect(prompt.messages[0].role).toBe("user");
      expect(prompt.messages[0].content.text).toContain("Tokyo");
      expect(prompt.messages[0].content.text).toContain("5 days");
    } finally {
      await ctx.close();
    }
  });

  it("executes get_current_weather and returns text + structuredContent", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({
            results: [
              {
                name: "London",
                country: "United Kingdom",
                latitude: 51.50853,
                longitude: -0.12574,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            current: {
              temperature_2m: 12,
              relative_humidity_2m: 80,
              apparent_temperature: 10,
              is_day: 1,
              precipitation: 0,
              rain: 0,
              showers: 0,
              snowfall: 0,
              weather_code: 3,
              cloud_cover: 100,
              pressure_msl: 1014,
              surface_pressure: 1011,
              wind_speed_10m: 15,
              wind_direction_10m: 200,
              wind_gusts_10m: 25,
            },
          }),
        ),
    );

    const ctx = await setupTestServer();
    try {
      const result = await ctx.request("tools/call", {
        name: "get_current_weather",
        arguments: { city: "London" },
      });

      expect(result.isError).toBeUndefined();
      expect(result.content[0].text).toContain(
        "Weather in London, United Kingdom",
      );
      expect(result.content[0].text).toContain("Condition: Overcast");
      expect(result.structuredContent).toMatchObject({
        city: "London",
        country: "United Kingdom",
        condition: "Overcast",
        temperature: 12,
      });
    } finally {
      await ctx.close();
    }
  });

  it("returns isError=true when a tool lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({})));

    const ctx = await setupTestServer();
    try {
      const result = await ctx.request("tools/call", {
        name: "get_current_weather",
        arguments: { city: "Atlantis" },
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe("No location found for Atlantis.");
    } finally {
      await ctx.close();
      }
  });

  it("executes get_weather_forecast with default days=3 and rejects out-of-range days", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          results: [
            {
              name: "Tokyo",
              country: "Japan",
              latitude: 35.6895,
              longitude: 139.69171,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          daily: {
            time: ["2026-12-01", "2026-12-02", "2026-12-03"],
            weather_code: [0, 1, 2],
            temperature_2m_max: [16, 15, 14],
            temperature_2m_min: [8, 7, 6],
            precipitation_sum: [0, 0, 0.5],
            precipitation_probability_max: [10, 10, 30],
            wind_speed_10m_max: [12, 14, 16],
            sunrise: [
              "2026-12-01T06:32",
              "2026-12-02T06:33",
              "2026-12-03T06:34",
            ],
            sunset: [
              "2026-12-01T16:28",
              "2026-12-02T16:28",
              "2026-12-03T16:28",
            ],
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const ctx = await setupTestServer();
    try {
      const result = await ctx.request("tools/call", {
        name: "get_weather_forecast",
        arguments: { city: "Tokyo" },
      });

      expect(fetchMock.mock.calls[1][0]).toContain("forecast_days=3");
      expect(result.isError).toBeUndefined();
      expect(result.content[0].text).toContain(
        "Weather forecast for Tokyo, Japan",
      );
      expect(result.structuredContent.forecast).toHaveLength(3);

      const invalidResult = await ctx.request("tools/call", {
        name: "get_weather_forecast",
        arguments: { city: "Tokyo", days: 10 },
      });
      expect(invalidResult.isError).toBe(true);
    } finally {
      await ctx.close();
    }
  });

  it("executes search_city and returns formatted matches", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            {
              name: "Paris",
              country: "France",
              admin1: "Île-de-France",
              latitude: 48.85341,
              longitude: 2.3488,
              timezone: "Europe/Paris",
              population: 2138551,
            },
          ],
        }),
      ),
    );

    const ctx = await setupTestServer();
    try {
      const result = await ctx.request("tools/call", {
        name: "search_city",
        arguments: { query: "Paris" },
      });

      expect(result.isError).toBeUndefined();
      expect(result.content[0].text).toContain("Found 1 matching locations:");
      expect(result.content[0].text).toContain("1. Paris");
      expect(result.structuredContent.results).toHaveLength(1);
    } finally {
      await ctx.close();
    }
  });
});
