import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(path.join(root, "client", "index.html"), "utf8");
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
const inline = scripts
  .map((match) => match[1])
  .filter((content) => content.includes("createApp"))
  .join("\n");
if (!inline) throw new Error("Application inline script not found");
const output = path.join(root, ".tmp-inline-app-check.js");
await writeFile(output, inline, "utf8");
console.log(output);
