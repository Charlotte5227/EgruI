import { SourceTextModule } from "node:vm";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
const resolve = createRequire(join(process.cwd(), "package.json")).resolve;
const files = new Set(readdirSync(root));
for (const name of files) {
  try {
    const mod = new SourceTextModule(readFileSync(join(root, name), "utf8"), { identifier: name });
    const imports = mod.moduleRequests?.map(x => x.specifier) ?? mod.dependencySpecifiers;
    for (const target of imports) {
      if (target.startsWith("./")) {
        if (!files.has(target.slice(2))) throw Error("missing");
      } else if (target === "discord.js" || target.startsWith("node:")) resolve(target);
      else throw Error("unknown import");
    }
  } catch {
    console.log(name);
    process.exitCode = 1;
    break;
  }
}
