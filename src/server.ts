import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { PendulumMCPClient, PendulumConfig } from "./client.js";
import { setupTools } from "./tools/index.js";

export async function createMCPServer(config: PendulumConfig) {
  // Validate config
  if (!config.url || !config.jwtSecret) {
    throw new Error("Both URL and JWT secret key are required");
  }

  const client = new PendulumMCPClient(config);

  const server = new McpServer(
    {
      name: "pendulum-mcp-server",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  // Register all tools
  try {
    console.error("🛠️  Registering MCP tools...");
    await setupTools(server, client);
    console.error("✅ MCP tools registered successfully");
  } catch (error) {
    throw new Error(`Failed to setup tools`);
  }

  // Connect to stdio transport for MCP communication
  try {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("🔌 MCP server connected to transport");
  } catch (error) {
    throw new Error(`Failed to connect MCP transport`);
  }

  return server;
}
