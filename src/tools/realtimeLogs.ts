import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";
import { z } from "zod";
import path from "path";
import os from "os";

// Single global monitoring session
let currentMonitoring: {
  controller: AbortController;
  logFile: string;
} | null = null;

export async function realtimeLogsTool(
  server: McpServer,
  client: PendulumMCPClient,
) {
  server.registerTool(
    "start-realtime-logs",
    {
      title: "Start Real-Time SSE Logs",
      description:
        "Start monitoring an SSE endpoint and log all received events where the monitoring lasts for a specified number of minutes. Make sure you direct the user to the FULL FILE PATH of the log file.",
      inputSchema: { duration: z.number().optional() },
    },
    async ({ duration }) => {
      // Stop any existing monitoring
      if (currentMonitoring) {
        currentMonitoring.controller.abort();
        currentMonitoring = null;
      }

      const durationMs = duration ? duration * 60 * 1000 : 60000;

      // Create log file
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const logFile = path.join(os.tmpdir(), `sse-monitor-${timestamp}.log`);

      const controller = new AbortController();
      currentMonitoring = { controller, logFile };

      // Start monitoring in background
      client
        .monitorSSEEndpoint(logFile, durationMs, controller.signal)
        .catch(() => {
          console.error("SSE monitoring error");
        })
        .finally(() => {
          currentMonitoring = null;
        });

      const returnData = {
        status: "started",
        duration: `${duration} minutes`,
        logFile,
        message: `SSE monitoring started. Events logging to ${logFile}`,
      };

      return {
        content: [{ type: "text", text: JSON.stringify(returnData) }],
      };
    },
  );

  server.registerTool(
    "stop-realtime-logs",
    {
      title: "Stop Real-Time SSE Logs",
      description: "Stop monitoring an active SSE endpoint logging session",
      inputSchema: {},
    },
    async () => {
      let returnData;
      if (!currentMonitoring) {
        returnData = {
          status: "none_active",
          message: "No SSE monitoring session is currently active",
        };
      } else {
        const logFile = currentMonitoring.logFile;

        currentMonitoring.controller.abort();
        currentMonitoring = null;

        returnData = {
          status: "stopped",
          logFile,
          message: `SSE monitoring stopped. Check ${logFile} for logged events`,
        };
      }

      return {
        content: [{ type: "text", text: JSON.stringify(returnData) }],
      };
    },
  );

  server.registerTool(
    "realtime-logs-status",
    {
      title: "Check Real-Time SSE Logs",
      description: "Check if SSE monitoring is currently active",
      inputSchema: {},
    },
    async () => {
      let returnData;
      if (!currentMonitoring) {
        returnData = {
          status: "inactive",
          message: "No SSE monitoring session is active",
        };
      } else {
        returnData = {
          status: "active",
          logFile: currentMonitoring.logFile,
          message: "SSE monitoring is currently active",
        };
      }

      return {
        content: [{ type: "text", text: JSON.stringify(returnData) }],
      };
    },
  );
}
