// Regenerate the optional keyless comparison set from the published demos.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { mix, fingerprint } from "../src/lib/mix.mjs";
import voices from "./voices.json" with { type: "json" };
await mkdir(".cache/fixtures", { recursive: true });
for (const id of [
  "payment",
  "rail",
  "city",
  ...Object.keys(voices).map((x) => "lang-" + x),
]) {
  const input = await readFile(".cache/samples/" + id + ".wav");
  for (const scene of id.startsWith("lang-")
    ? ["quiet"]
    : ["quiet", "station", "traffic", "market"]) {
    for (const level of scene === "quiet" ? [0] : [25, 50, 75, 100]) {
      const audio = await mix(input, scene, level);
      const file = id + "_" + scene + "_" + level + "_" + fingerprint(audio);
      await writeFile(".cache/fixtures/" + file + ".wav", audio);
    }
  }
}
