import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { createClient, type Client } from "@libsql/client";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { databaseConfig } from "../databaseConfig.js";

export const ORBIT_TABLE =
  "CREATE TABLE IF NOT EXISTS orbit (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private connection?: Promise<Client>;

  getClient() {
    return (this.connection ??= this.connect().catch((error) => {
      this.connection = undefined;
      throw error;
    }));
  }

  private async connect() {
    const { url, authToken } = databaseConfig(process.env);
    const dir = join(homedir(), ".orbit-planner");
    if (!url) await mkdir(dir, { recursive: true });
    const client = createClient({
      url: url || "file:" + join(dir, "orbit.sqlite").split("\\").join("/"),
      authToken,
    });
    try {
      await client.execute(ORBIT_TABLE);
      return client;
    } catch (error) {
      client.close();
      throw error;
    }
  }

  async ready() {
    await (await this.getClient()).execute("SELECT 1");
  }

  async close() {
    const connection = this.connection;
    this.connection = undefined;
    if (connection) (await connection).close();
  }

  onApplicationShutdown() {
    return this.close();
  }
}
