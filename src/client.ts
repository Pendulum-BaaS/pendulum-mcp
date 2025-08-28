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

  // async create(collection: string, data: any) {
  //   return this.makeRequest(`/api/collections/${collection}`, {
  //     method: 'POST',
  //     body: JSON.stringify({
  //       action: 'create',
  //       data
  //     })
  //   });
  // }

  // async update(collection: string, id: string, data: any) {
  //   return this.makeRequest(`/api/collections/${collection}`, {
  //     method: 'POST',
  //     body: JSON.stringify({
  //       action: 'update',
  //       id,
  //       data
  //     })
  //   });
  // }

  // async delete(collection: string, id: string) {
  //   return this.makeRequest(`/api/collections/${collection}`, {
  //     method: 'POST',
  //     body: JSON.stringify({
  //       action: 'delete',
  //       id
  //     })
  //   });
  // }

  // Events operations

  // Schema inference
  // async inferSchema(collection: string) {
  //   try {
  //     // Get sample of documents to infer schema
  //     const sample = await this.getAll(collection, { limit: 10 });
  //     return this.analyzeSchema(sample);
  //   } catch (error) {
  //     return {
  //       error: `Failed to infer schema: ${error.message}`,
  //       fields: {},
  //       sampleCount: 0
  //     };
  //   }
  // }

  // private analyzeSchema(documents: any[]) {
  //   if (!documents || !documents.length) {
  //     return { fields: {}, sampleCount: 0, message: 'No documents found' };
  //   }

  //   const schema: Record<string, any> = {};

  //   documents.forEach(doc => {
  //     if (doc && typeof doc === 'object') {
  //       Object.keys(doc).forEach(key => {
  //         const value = doc[key];
  //         const type = Array.isArray(value) ? 'array' : typeof value;

  //         if (!schema[key]) {
  //           schema[key] = {
  //             type,
  //             examples: [],
  //             nullable: false
  //           };
  //         }

  //         // Track if field can be null
  //         if (value === null || value === undefined) {
  //           schema[key].nullable = true;
  //         }

  //         // Collect examples (max 3)
  //         if (schema[key].examples.length < 3 && value !== null && value !== undefined) {
  //           schema[key].examples.push(value);
  //         }
  //       });
  //     }
  //   });

  //   return {
  //     fields: schema,
  //     sampleCount: documents.length,
  //     message: `Schema inferred from ${documents.length} documents`
  //   };
  // }

  // // User operations (assuming you have a users collection)
  // async getUsers(options?: { limit?: number; filter?: any }) {
  //   return this.getAll('users', options);
  // }

  // async getUserById(id: string) {
  //   return this.getOne('users', { id });
  // }

  // // Health check method
  // async testConnection() {
  //   try {
  //     await this.getActiveUsers();
  //     return { success: true, message: 'Connection successful' };
  //   } catch (error) {
  //     return { success: false, message: error.message };
  //   }
  // }
}

/*
1. get number of connected clients - DONE
2. health status of app server and events server - DONE
2. validate schema - DONE
4. infer schema - DONE
5. connect to real-time server and store events in logs somewhere?
6. Usage analytics / log analysis
*/
