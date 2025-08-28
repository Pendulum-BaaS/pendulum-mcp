#!/usr/bin/env node
import { program } from "commander";
import { createMCPServer } from "./server.js";

program
  .name("pendulum-mcp")
  .description("MCP server for Pendulum BaaS")
  .requiredOption("--url <url>", "ALB URL for your Pendulum deployment")
  .requiredOption(
    "--jwt-secret <jwtSecret>",
    "JWT Secret key found in AWS Secrets Manager",
  )
  .action(async (options) => {
    console.error("Starting Pendulum MCP server...");
    console.error(`Connecting to: ${options.url}`);

    try {
      await createMCPServer({
        url: options.url,
        jwtSecret: options.jwtSecret,
      });

      console.error("MCP server running. Connect your AI tool now.");
      console.error("Press Ctrl+C to stop.");
    } catch (error) {
      console.error("Failed to start MCP server");
      process.exit(1);
    }
  });

program.parse();
