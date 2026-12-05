import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const workerPath = resolve(projectRoot, "dist/server/index.js");
const manifestPath = resolve(projectRoot, "dist/.openai/hosting.json");

const [source, manifest] = await Promise.all([
  readFile(workerPath, "utf8"),
  readFile(manifestPath, "utf8"),
]);
JSON.parse(manifest);

// A data URL forces ESM parsing even though the generated output has no package.json.
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const workerModule = await import(moduleUrl);
assert.equal(
  typeof workerModule.default?.fetch,
  "function",
  `${pathToFileURL(workerPath)} must export default.fetch`,
);

const response = await workerModule.default.fetch(
  new Request("https://egrui-operations.example/", { headers: { "oai-authenticated-user-email": "operator@example.test" } }),
  {},
);
assert.equal(response.status, 200, "the app route must render successfully");
const page = await response.text();
const inlineScript = page.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(inlineScript, "the page must include its app script");
new vm.Script(inlineScript, { filename: "egrui-client.js" });
assert.match(page, /エグルアイ運営室/);
assert.match(page, /void処理/);

console.log("Artifact is valid ESM and exports default.fetch");
