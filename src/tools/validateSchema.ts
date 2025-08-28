import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PendulumMCPClient } from "../client.js";
import { z } from "zod";

export async function validateSchemaTool(
  server: McpServer,
  client: PendulumMCPClient,
) {
  server.registerTool(
    "validate-schema",
    {
      title: "Validate Schema",
      description:
        "Fetches all or a limited number of documents from a collection and returns for comparison against given schema",
      inputSchema: {
        collection: z.string(),
        limit: z.number().optional(),
      },
    },
    async ({ collection, limit }) => {
      try {
        let documents;
        if (limit) {
          documents = await client.getSome(collection, limit);
        } else {
          documents = await client.getAll(collection);
        }

        const data = {
          collection: collection,
          documents: documents,
          totalDocuments: documents.length,
          message:
            "Analyze these documents against the expected schema and return the number of records where the schema does not match the expected schema and their _id values",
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
