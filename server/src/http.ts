import { createServer as createHttpServer,type IncomingMessage } from "node:http";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import { createServer } from "./server.js";
import { randomUUID } from "node:crypto";
import { isInitializeRequest } from "@modelcontextprotocol/server";

const PORT = Number(process.env.PORT ?? 3000);
const sessions = new Map<string, NodeStreamableHTTPServerTransport>();

async function readRequestBody(req:IncomingMessage,):Promise<unknown> {
    if(req.method!=="POST"){
        return undefined;
    }
    const chunks:Buffer[]=[];

    for await(const chunk of req){
        chunks.push(Buffer.from(chunk));
    }

    const rawBody = Buffer.concat(chunks).toString("utf-8");

    if(!rawBody){
        return undefined;
    }

    return JSON.parse(rawBody);
}

const httpServer = createHttpServer(async (req, res) => {
  const pathname = new URL(
    req.url ?? "/",
    `http://${req.headers.host ?? "localhost"}`,
  ).pathname;

  if (pathname !== "/mcp") {
    res.writeHead(404).end("Not Found");
    return;
  }

  try {
    let body: unknown;
    try {
      body = await readRequestBody(req);
    } catch (error) {
      if (error instanceof SyntaxError) {
        res.writeHead(400).end("Bad Request: Invalid JSON");
        return;
      }
      throw error;
    }

    const sessionId = req.headers["mcp-session-id"];

    let transport: NodeStreamableHTTPServerTransport | undefined;

    if(typeof sessionId === 'string'){
        transport = sessions.get(sessionId);

        if(!transport){
            res.writeHead(404).end('Session not found');
            return;
        }
    }
    else if(isInitializeRequest(body)){
        let newTransport!: NodeStreamableHTTPServerTransport;

        newTransport = new NodeStreamableHTTPServerTransport({
            sessionIdGenerator : () => randomUUID(),

            onsessioninitialized:(id)=>{
                sessions.set(id,newTransport);
                console.error(`MCP session initialized: ${id}`);
            }
        })
        newTransport.onclose=()=>{
            const id = newTransport.sessionId;

            if(id){
                sessions.delete(id);
                console.error(`MCP session closed: ${id}`);
            }
        }
        const mcpServer = createServer();
 await mcpServer.connect(newTransport);
      await newTransport.handleRequest(req, res, body);

      return;
    } else {
      res.writeHead(400).end("Bad Request: Missing or invalid session");
      return;
    }

    // Process the request using the existing session.
    await transport.handleRequest(req, res, body);
  } catch (error) {
    console.error("MCP HTTP request failed.", error);

    if (!res.headersSent) {
      res.writeHead(500).end("Internal Server Error");
    }
  }
});

httpServer.listen(PORT, "127.0.0.1", () => {
  console.error(
    `Weather MCP HTTP server running at http://127.0.0.1:${PORT}/mcp`,
  );
});
