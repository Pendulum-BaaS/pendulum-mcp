import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";

export async function connectedClientsTool(
  server: McpServer,
  client: PendulumMCPClient,
) {
  server.registerTool(
    "get-active-users",
    {
      title: "Get Number of Active Users",
      description:
        "Get the number of currently active users connected to the deployed events server",
      inputSchema: {},
    },
    async () => {
      let data;
      try {
        const healthData = await client.getActiveUsers();
        data = {
          activeUsers: healthData.clients || 0,
          timestamp: new Date().toISOString(),
          status: "healthy",
        };
      } catch (error) {
        if (error instanceof Error) {
          data = {
            activeUsers: 0,
            timestamp: new Date().toISOString(),
            status: "error",
            error: error.message,
          };
        } else {
          data = {
            activeUsers: 0,
            timestamp: new Date().toISOString(),
            status: "error",
            error: "Unknown error occurred",
          };
        }
      }

      return {
        content: [{ type: "text", text: JSON.stringify(data) }],
      };
    },
  );
}
