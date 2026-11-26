# Weather MCP

A hands-on project to learn the [Model Context Protocol](https://modelcontextprotocol.io) by building a weather server and client in TypeScript.

## Stack

TypeScript · Node.js · MCP SDK · Zod · Open-Meteo API · STDIO transport

## Structure

```
weather-mcp/
├── server/   # MCP server with weather tool
└── client/   # Custom MCP client (STDIO)
```

## Running

```bash
# Build server
cd server && npm install && npm run build

# Run client
cd ../client && npm install && npm run dev -- London
```

## What it does

- Geocodes a city name using Open-Meteo Geocoding API
- Fetches live weather (temp, humidity, wind, condition)
- Exposes it as an MCP tool callable by any MCP client

## Debugging

Launch config is in `.vscode/launch.json`. Run the client, then press `F5` → *Attach to Weather MCP Server*.
