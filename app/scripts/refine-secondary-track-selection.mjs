import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = path.join(root, "client", "index.html");
let html = await readFile(indexPath, "utf8");

const changes = [
  ['v-model="onboardingForm.stage"', 'v-model="onboardingForm.stage" @change="onboardingForm.subject=\'\'"'],
  ['v-model="onboardingForm.secondaryTrack"', 'v-model="onboardingForm.secondaryTrack" @change="onboardingForm.subject=\'\'"'],
  ['v-model="settings.profile.stage"', 'v-model="settings.profile.stage" @change="settings.profile.subject=\'\'"'],
  ['v-model="settings.profile.secondaryTrack"', 'v-model="settings.profile.secondaryTrack" @change="settings.profile.subject=\'\'"'],
];

for (const [from, to] of changes) {
  const first = html.indexOf(from);
  if (first < 0 || html.indexOf(from, first + from.length) >= 0) throw new Error(`Expected one ${from}`);
  html = `${html.slice(0, first)}${to}${html.slice(first + from.length)}`;
}

await writeFile(indexPath, html, "utf8");
console.log("Secondary track selection reset behavior applied");
