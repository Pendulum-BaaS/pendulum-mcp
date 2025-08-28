import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";

export async function healthCheckTool(
  server: McpServer,
  client: PendulumMCPClient,
) {
  server.registerTool(
    "check-health-status",
    {
      title: "Health Status Check",
      description: "Check health status of both app and events servers",
      inputSchema: {},
    },
    async () => {
      let data;
      try {
        const eventsHealthData = await client.eventServiceHealthy();
        const appHealthData = await client.appServiceHealthy();

        data = {
          eventHealth: eventsHealthData ? "healthy" : "down",
          appHealth: appHealthData ? "healthy" : "down",
        };

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
        };
      } catch {
        return {
          content: [
            { type: "text", text: "Error: could not check health status" },
          ],
        };
      }
    },
  );
}
