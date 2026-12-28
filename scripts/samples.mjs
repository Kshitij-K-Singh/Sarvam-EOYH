// Cache short speech excerpts from the official Bulbul v4 demo for local playback.
// Source and transcripts: https://www.sarvam.ai/apis/text-to-speech
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync } from "node:fs";
const dir = ".cache/samples";
mkdirSync(dir, { recursive: true });
const excerpts = [
  ["collections-aparna-v4", "payment", 4.86, 12],
  ["deck-railway-sanchita", "rail", 14.27, 17.96],
  ["deck-bengaluru-english", "city", 1, 7.2],
];
for (const [source, id, start, end] of excerpts) {
  const output = dir + "/" + id + ".wav";
  if (existsSync(output)) continue;
  const mp3 = dir + "/" + source + ".mp3";
  if (!existsSync(mp3)) {
    execFileSync("curl", [
      "--fail",
      "--silent",
      "--show-error",
      "--location",
      "--retry",
      "2",
      "--max-time",
      "35",
      "https://assets.sarvam.ai/Pages/tts/bulbul-v4/audio/" + source + ".mp3",
      "-o",
      mp3 + ".part",
    ]);
    renameSync(mp3 + ".part", mp3);
  }
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    mp3,
    "-ss",
    String(start),
    "-to",
    String(end),
    "-ar",
    "24000",
    "-ac",
    "1",
    "-map_metadata",
    "-1",
    output + ".part.wav",
  ]);
  renameSync(output + ".part.wav", output);
}
import voices from "./voices.json" with { type: "json" };
for (const [code, url] of Object.entries(voices)) {
  const dest = dir + "/lang-" + code;
  if (existsSync(dest + ".wav")) continue;
  execFileSync("curl", ["-fsSL", "--retry", "2", url, "-o", dest + ".mp3"]);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    dest + ".mp3",
    "-ar",
    "24000",
    "-ac",
    "1",
    "-map_metadata",
    "-1",
    dest + ".wav",
  ]);
}
