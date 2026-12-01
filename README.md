# Weather MCP

A weather server and client built with the [Model Context Protocol](https://modelcontextprotocol.io) in TypeScript, powered by the Open-Meteo API and Gemini function calling over STDIO and Streamable HTTP transports.

## Stack

TypeScript · Node.js · MCP SDK · Zod · Open-Meteo API · Google Gemini (`@google/genai`) · STDIO · Streamable HTTP

## Structure

```text
weather-mcp/
├── server/
│   └── src/
│       ├── prompts/     # MCP prompt registrations
│       ├── resources/   # MCP resource registrations
│       ├── schemas/     # Zod input/output schemas
│       ├── services/    # Open-Meteo API client logic
│       ├── tools/       # MCP tool registrations
│       ├── types/       # Shared TypeScript types
│       ├── utils/       # HTTP, formatting, and error helpers
│       ├── server.ts    # McpServer factory
│       ├── index.ts     # STDIO server entrypoint
│       └── http.ts      # Streamable HTTP server entrypoint
└── client/
    ├── .env.example     # Environment variable template (GEMINI_API_KEY)
    └── src/
        ├── llm/
        │   ├── gemini.client.ts  # GoogleGenAI client setup
        │   ├── gemini.tools.ts   # MCP Tool -> Gemini FunctionDeclaration
        │   └── gemini.agent.ts   # Gemini + MCP tool-calling agent loop
        ├── index.ts     # Direct MCP tool CLI client
        └── ask.ts       # Gemini AI weather assistant (one-shot & interactive chat)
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

### 2. Direct MCP Tool CLI

From `client/` (in PowerShell):

```powershell
# Current weather
npm start -- get_current_weather '{\"city\":\"London\"}'

# Multi-day forecast (1–7 days)
npm start -- get_weather_forecast '{\"city\":\"Tokyo\",\"days\":5}'

# Search cities
npm start -- search_city '{\"query\":\"Paris\"}'
```

> Rebuild `server/` (`npm run build`) whenever you change server code for STDIO runs.

## Features

- **Tools:** `get_current_weather`, `get_weather_forecast`, `search_city`
- **Resources:** `weather://weather-codes`, `weather://cities/{city}`
- **Prompt:** `analyze_weather`
- **Transports:** STDIO (`index.ts`) and Streamable HTTP (`http.ts`)
- **LLM Integration:** Gemini tool-calling loop with allowlist validation, max-round guard, and multi-turn chat history

## Testing with MCP Inspector

```powershell
cd server
npx @modelcontextprotocol/inspector node dist/index.js
```
