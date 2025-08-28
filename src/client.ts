import jwt from "jsonwebtoken";
import fs from "fs/promises";

export interface PendulumConfig {
  url: string;
  jwtSecret: string;
}

export class PendulumMCPClient {
  private baseUrl: string;
  private jwtSecret: string;

  constructor(config: PendulumConfig) {
    this.baseUrl = config.url.replace(/\/$/, "");
    this.jwtSecret = config.jwtSecret;
  }

  generateAdminToken() {
    const adminToken = jwt.sign(
      {
        userId: "mcp-client",
        role: "admin",
      },
      this.jwtSecret,
      { expiresIn: "24h" },
    );

    return adminToken;
  }

  private async makeRequest(endpoint: string) {
    const token = this.generateAdminToken();

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `HTTP ${response.status}: ${response.statusText} - ${errorText}`,
      );
    }

    return response.json();
  }

  async getActiveUsers() {
    return this.makeRequest("/pendulum-events/health");
  }

  async appServiceHealthy() {
    const response = await fetch(`${this.baseUrl}/pendulum/health`);
    return response.ok;
  }

  async eventServiceHealthy() {
    const response = await fetch(`${this.baseUrl}/pendulum-events/health`);
    return response.ok;
  }

  async getAll(collection: string) {
    return this.makeRequest(`/pendulum/api?collection=${collection}`);
  }

  async getSome(collection: string, limit: number) {
    return this.makeRequest(
      `/pendulum/api?collection=${collection}&limit=${limit}`,
    );
  }

  async monitorSSEEndpoint(
    logFile: string,
    durationMs: number,
    signal: AbortSignal,
  ) {
    const startTime = Date.now();
    let eventCount = 0;

    // Initialize log file
    await fs.writeFile(
      logFile,
      `SSE Monitor Started: ${new Date().toISOString()}\n`,
    );
    await fs.appendFile(logFile, `Max Duration: ${durationMs / 1000}s\n`);
    await fs.appendFile(logFile, "=".repeat(50) + "\n\n");

    try {
      const token = this.generateAdminToken();

      const response = await fetch(`${this.baseUrl}/pendulum-events/events`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
          "Cache-Control": "no-cache",
        },
        signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error("No response body");

      // Auto-stop after duration
      const timeout = setTimeout(() => {
        if (!signal.aborted) {
          console.error(
            `SSE monitoring auto-stopped after ${durationMs / 1000}s`,
          );
          signal.dispatchEvent(new Event("abort"));
        }
      }, durationMs);

      // Read SSE stream
      while (!signal.aborted) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);
        const timestamp = new Date().toISOString();

        await fs.appendFile(logFile, `[${timestamp}] ${chunk}\n`);
        eventCount++;
      }

      clearTimeout(timeout);
    } catch (error) {
      if (!signal.aborted) {
        if (error instanceof Error) {
          await fs.appendFile(logFile, `\nERROR: ${error.message}\n`);
        } else {
          await fs.appendFile(logFile, "Unknown error occurred");
        }
      }
    }

    // Write summary
    const actualDuration = (Date.now() - startTime) / 1000;

    await fs.appendFile(logFile, `\n${"=".repeat(50)}\n`);
    await fs.appendFile(
      logFile,
      `Monitor Ended: ${new Date().toISOString()}\n`,
    );
    await fs.appendFile(logFile, `Actual Duration: ${actualDuration}s\n`);
    await fs.appendFile(logFile, `Events Received: ${eventCount}\n`);

    console.error(
      `SSE monitoring completed. ${eventCount} events logged to ${logFile}`,
    );
  }
}
