import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";
import { healthCheckTool } from "./healthCheck.js";
import { connectedClientsTool } from "./connectedClients.js";
import { inferSchemaTool } from "./inferSchema.js";
import { validateSchemaTool } from "./validateSchema.js";
import { realtimeLogsTool } from "./realtimeLogs.js";

export async function setupTools(server: McpServer, client: PendulumMCPClient) {
  const tools = [
    { name: "healthCheck", setupFn: healthCheckTool },
    { name: "connectedClients", setupFn: connectedClientsTool },
    { name: "inferSchema", setupFn: inferSchemaTool },
    { name: "validateSchema", setupFn: validateSchemaTool },
    { name: "realtimeLogs", setupFn: realtimeLogsTool },
  ];

  console.error("📋 Setting up MCP tools...");

  for (const tool of tools) {
    try {
      await tool.setupFn(server, client);
      console.error(`  ✅ ${tool.name} tools registered`);
    } catch (error) {
      console.error(`  ❌ Failed to setup ${tool.name} tools:`);
      throw error;
    }
  }
}
