# Weather MCP

A weather server and client built with the [Model Context Protocol](https://modelcontextprotocol.io) in TypeScript, powered by the Open-Meteo API and Gemini function calling over STDIO and Streamable HTTP transports.

## Stack

TypeScript · Node.js · MCP SDK · Zod · Open-Meteo API · Google Gemini (`@google/genai`) · Vitest · STDIO · Streamable HTTP

## Architecture

```text
                          User Input
                              │
        ┌─────────────────────┴─────────────────────┐
        ▼                                           ▼
  [ index.ts ]                                 [ ask.ts ]
  (Direct Tool CLI)                            (/analyze, /city, /codes, exit)
        │                                           │
        │                         ┌─────────────────┼─────────────────┐
        │                         ▼                 ▼                 ▼
        │                   /city, /codes       /analyze        Weather Question
        │                   (readResource)     (getPrompt)            │
        │                         │                 └────────┬────────┘
        │                         │                          ▼
        │                         │                [ Multi-Turn History ]
        │                         │                          │
        │                         │                          ▼
        │                         │                [ Gemini Agent Loop ] ◄──────────┐
        │                         │                (gemini.agent.ts, max 5)         │
        │                         │                          │                      │
        │                         │               (Gemini Streaming API)            │
        │                         │                          │                      │
        │                         │              ┌───────────┴──────────┐           │
        │                         │              ▼                      ▼           │
        │                         │        [ Final Text ]       [ Function Call ]   │
        │                         │              │                      │           │
        │                         │          (to user)                  ▼           │
        │                         │                            [ Tool Allowlist ]   │
        │                         │                                     │           │
        └─────────────────────────┴──────────────────┐                  │           │
                                                     ▼                  ▼           │
                                                [ MCP Client (HTTP / STDIO) ] ──────┘
                                                              │         (functionResponse)
                                                              ▼
                                                [ Weather MCP Server (server.ts) ]
                                                              │
                        ┌─────────────────────────────────────┼──────────────────────────┐
                        ▼                                     ▼                          ▼
                [ Weather Tools ]                     [ MCP Resources ]          [ MCP Prompts ]
                (get_current_weather,                 (weather-codes,            (analyze_weather)
                 get_weather_forecast,                 cities/{city})
                 search_city)                                 │
                        │                                     │ (cities/{city})
                        └──────────────────┬──────────────────┘
                                           ▼
                                  [ Open-Meteo APIs ]
                                  (Geocoding & Forecast)
```

## Structure

```text
weather-mcp/
├── server/
│   ├── src/
│   │   ├── prompts/     # MCP prompt registrations
│   │   ├── resources/   # MCP resource registrations
│   │   ├── schemas/     # Zod input/output schemas
│   │   ├── services/    # Open-Meteo API client logic
│   │   ├── tools/       # MCP tool registrations
│   │   ├── types/       # Shared TypeScript types
│   │   ├── utils/       # HTTP, formatting, and error helpers
│   │   ├── server.ts    # McpServer factory
│   │   ├── index.ts     # STDIO server entrypoint
│   │   └── http.ts      # Stateful Streamable HTTP server entrypoint
│   └── tests/           # Vitest unit & integration tests
└── client/
    ├── .env.example     # Environment variable template (GEMINI_API_KEY, GEMINI_MODEL)
    ├── src/
    │   ├── llm/
    │   │   ├── gemini.client.ts  # GoogleGenAI client setup
    │   │   ├── gemini.tools.ts   # MCP Tool -> Gemini FunctionDeclaration
    │   │   └── gemini.agent.ts   # Gemini + MCP tool-calling agent loop
    │   ├── index.ts     # Interactive MCP tool CLI client (Streamable HTTP)
    │   └── ask.ts       # Gemini AI weather assistant (one-shot & interactive chat)
    └── tests/           # Vitest unit tests for Gemini integration
```

## Setup & Installation

Requires Node.js (v20.6+ for `--env-file` support).

```powershell
# 1. Install and build the server
cd server
npm install
npm run build

# 2. Install client dependencies & configure Gemini API key
cd ..\client
npm install
copy .env.example .env
# Add your GEMINI_API_KEY inside client/.env
```

## Running

### 1. Gemini AI Assistant (Streamable HTTP)

Start the HTTP MCP server in one terminal:

```powershell
cd server
npm run dev:http
```

Then from `client/` in another terminal:

```powershell
# Interactive multi-turn chat
npm run ask

# Or ask a single question
npm run ask -- "Should I carry an umbrella in Mumbai for the next 3 days?"
```

### 2. Interactive MCP Tool CLI (Streamable HTTP)

With the HTTP server running (`npm run dev:http`), start the interactive CLI from `client/`:

```powershell
cd client
npm start
```

It will prompt you for a city resource, render `analyze_weather`, and let you select tools and enter validated arguments interactively until you type `exit`.

> Rebuild `server/` (`npm run build`) whenever you change server code for STDIO runs (`npm start` in `server/` or MCP Inspector).

## Features

- **Tools:** `get_current_weather`, `get_weather_forecast`, `search_city`
- **Resources:** `weather://weather-codes`, `weather://cities/{city}`
- **Prompt:** `analyze_weather`
- **Transports:** STDIO (`index.ts`) and Streamable HTTP (`http.ts`)
- **LLM Integration:** Gemini tool-calling loop with allowlist validation, max-round guard, and multi-turn chat history

## Testing

```powershell
# Run server tests
cd server
npm test

# Run client tests
cd ..\client
npm test

# Watch mode / coverage (in either server/ or client/)
npm run test:watch
npm run test:coverage
```

## Testing with MCP Inspector

```powershell
cd server
npx @modelcontextprotocol/inspector node dist/index.js
```
