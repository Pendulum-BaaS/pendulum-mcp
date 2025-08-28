import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";
import { z } from "zod";

export async function inferSchemaTool(
  server: McpServer,
  client: PendulumMCPClient,
) {
  server.registerTool(
    "infer-schema",
    {
      title: "Infer Schema",
      description:
        "Fetches a sample of documents from a collections and returns them to infer the schema",
      inputSchema: { collection: z.string() },
    },
    async ({ collection }) => {
      try {
        const SAMPLE_LIMIT = 10;
        const documents = await client.getSome(collection, SAMPLE_LIMIT);

        const data = {
          collection: collection,
          documents: documents,
          totalDocuments: documents.length,
          message:
            "Analyze this sample of documents and infer the schema from them, returned as a JSON object",
        };

        return {
          content: [{ type: "text", text: JSON.stringify(data) }],
        };
      } catch {
        return {
          content: [{ type: "text", text: "Error: could not fetch documents" }],
        };
      }
    },
  );
}
