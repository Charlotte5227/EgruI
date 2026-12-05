import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "dist");
await rm(out, { recursive: true, force: true });
await mkdir(resolve(out, "server"), { recursive: true });
await mkdir(resolve(out, ".openai"), { recursive: true });
await writeFile(resolve(out, "server/index.js"), await readFile(resolve(root, "worker/index.js")));
await writeFile(resolve(out, "server/world-state.js"), await readFile(resolve(root, "worker/world-state.js")));
await writeFile(resolve(out, ".openai/hosting.json"), await readFile(resolve(root, ".openai/hosting.json")));
console.log(`Built ${out}`);
