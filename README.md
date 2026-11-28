# Weather MCP

A weather server and client built with the [Model Context Protocol](https://modelcontextprotocol.io) in TypeScript using the Open-Meteo API over STDIO transport.

## Stack

TypeScript · Node.js · MCP SDK · Zod · Open-Meteo API · STDIO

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
│       └── index.ts     # STDIO server entrypoint
└── client/
    └── src/
        └── index.ts     # Custom STDIO MCP client
```

## Setup & Installation

Requires Node.js (v18+).

```powershell
# 1. Install and build the server
cd server
npm install
npm run build

# 2. Install client dependencies
cd ..\client
npm install
```

## Running

From the `client/` directory (in PowerShell):

```powershell
# Current weather
npm start -- get_current_weather '{\"city\":\"London\"}' London

# Multi-day forecast (1–7 days)
npm start -- get_weather_forecast '{\"city\":\"Tokyo\",\"days\":5}' Tokyo

# Search cities
npm start -- search_city '{\"query\":\"Paris\"}' Paris
```

> Rebuild `server/` (`npm run build`) whenever you change server code.

## Features

- **Tools:** `get_current_weather`, `get_weather_forecast`, `search_city`
- **Resources:** `weather://weather-codes`, `weather://cities/{city}`
- **Prompt:** `analyze_weather`

## Testing with MCP Inspector

```powershell
cd server
npx @modelcontextprotocol/inspector node dist/index.js
```
