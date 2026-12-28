// Reproduce the same sound for the browser, the recognizer and the report.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
export const fingerprint = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
export function pcm(wave) {
  let rate = 0;
  for (let offset = 12; offset + 8 <= wave.length;) {
    const name = wave.toString("ascii", offset, offset + 4);
    const len = wave.readUInt32LE(offset + 4);
    offset += 8;
    if (name === "fmt ") {
      if (
        wave.readUInt16LE(offset) !== 1 ||
        wave.readUInt16LE(offset + 2) !== 1 ||
        wave.readUInt16LE(offset + 14) !== 16
      )
        throw Error("Mixing requires mono 16-bit PCM");
      rate = wave.readUInt32LE(offset + 4);
    }
    if (name === "data" && rate && len > 0 && offset + len <= wave.length) {
      const samples = new Float64Array(Math.floor(len / 2));
      let power = 0;
      for (let i = 0; i < samples.length; i++) {
        const x = wave.readInt16LE(offset + 2 * i);
        samples[i] = x;
        power += x * x;
      }
      return { offset, samples, rate, rms: Math.sqrt(power / samples.length) };
    }
    offset += len + (len % 2);
  }
  throw Error("Unsupported WAV");
}
export async function mix(wave, scene, level) {
  if (scene === "quiet" || !level) return wave;
  if (
    !["station", "traffic", "market"].includes(scene) ||
    ![25, 50, 75, 100].includes(level)
  )
    throw Error("Invalid mix");
  const voice = pcm(wave);
  const ambience = pcm(await readFile("assets/" + scene + ".wav"));
  const gain = (voice.rms / ambience.rms) * [0, 0.27, 0.55, 1, 1.8][level / 25];
  const out = Buffer.from(wave);
  let peak = 1;
  for (let i = 0; i < voice.samples.length; i++) {
    const position = (i * ambience.rate) / voice.rate;
    const a = Math.floor(position),
      t = position - a,
      n = ambience.samples.length;
    const background =
      ambience.samples[a % n] * (1 - t) + ambience.samples[(a + 1) % n] * t;
    const fade = Math.min(1, (voice.samples.length - i) / (voice.rate * 0.065));
    voice.samples[i] += gain * background * fade;
    peak = Math.max(peak, Math.abs(voice.samples[i]));
  }
  const limit = Math.min(1, 31400 / peak);
  for (let i = 0; i < voice.samples.length; i++)
    out.writeInt16LE(
      Math.round(voice.samples[i] * limit),
      voice.offset + i * 2,
    );
  return out;
}
