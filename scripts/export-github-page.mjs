import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(resolve(root, "worker/index.js"), "utf8");
const match = source.match(/const html = String\.raw`([\s\S]*?)`;/);
if (!match) throw new Error("Could not find the embedded application page.");

const apiBase = "https://egrui-operations.charlotte-5227.chatgpt.site";
const page = match[1].replace("const API_BASE='';", `const API_BASE='${apiBase}';`)
  .replace("<meta name=\"theme-color\" content=\"#111c1a\">", "<meta name=\"theme-color\" content=\"#111c1a\"><meta name=\"robots\" content=\"noindex,nofollow\">");
if (!page.includes(`const API_BASE='${apiBase}';`)) throw new Error("The shared API URL was not inserted.");

const output = resolve(root, "github-pages/index.html");
await mkdir(dirname(output), { recursive: true });
await writeFile(output, page, "utf8");
console.log(`Generated ${output}`);
