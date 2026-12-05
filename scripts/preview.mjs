import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const localDir = resolve(root, ".local-preview");
await mkdir(localDir, { recursive: true });
const database = new DatabaseSync(resolve(localDir, "egrui.sqlite"));
database.exec(await readFile(resolve(root, "drizzle/0000_initial.sql"), "utf8"));
database.exec(await readFile(resolve(root, "drizzle/0001_entity_records.sql"), "utf8"));
const db = {
  prepare(sql) {
    return {
      bind(...values) {
        return {
          async all() { return { results: database.prepare(sql).all(...values) }; },
          async first() { return database.prepare(sql).get(...values) || null; },
          async run() { return { success: true, meta: database.prepare(sql).run(...values) }; },
        };
      },
    };
  },
  async batch(statements) {
    database.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map((statement) => statement.run());
      database.exec("COMMIT");
      return results;
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  },
};
const worker = await import(pathToFileURL(resolve(root, "dist/server/index.js")));
const env = { DB: db };

const server = createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers(incoming.headers);
    headers.set("oai-authenticated-user-id", "local-preview-operator");
    headers.set("oai-authenticated-user-email", "プレビュー運営者");
    const chunks = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const init = { method: incoming.method, headers };
    if (incoming.method !== "GET" && incoming.method !== "HEAD") init.body = Buffer.concat(chunks);
    const request = new Request("http://127.0.0.1:4173" + incoming.url, init);
    const response = await worker.default.fetch(request, env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    outgoing.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    outgoing.end(String(error));
  }
});

server.listen(4173, "127.0.0.1", () => console.log("Local preview: http://127.0.0.1:4173"));
