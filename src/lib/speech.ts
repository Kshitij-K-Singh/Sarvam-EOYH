import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { AppError, bulbul, hasKey, ProAccessError } from "./provider";
export { AppError, hasKey } from "./provider";
import type { Clip } from "./types";
import type { Scenario } from "./scenarios";

const personas: Record<string, string> = {
  hi: "ishita_hi_numbers",
  ta: "arun_ta_customer",
  te: "pooja_te_conversation",
  gu: "pooja_gu_customer",
  mr: "soham_mr_narration",
  pa: "anand_pa_customer",
  kn: "sahana_kn_customer",
  bn: "roopa_bn_conversational",
  ml: "midhun_ml_companion",
  od: "ashis_or_customer",
};
// Pro has a separate roster. A language code is required even for multilingual speakers.
const proVoices: Record<string, string> = {
  hi: "ishita_hi_banking",
  ta: "gokul_ta_narration",
  te: "kavitha_te_narration",
  mr: "mrunal_mr_narration",
  pa: "harpreet_pa_narration",
  kn: "suchitra_kn_narration",
  bn: "bimal_bn_suspense",
};
export function settings(
  code = "hi",
  model = process.env.SARVAM_MODEL || "bulbul:v4-pro",
): NonNullable<Clip["settings"]> & { model: string; speaker: string } {
  if (model === "bulbul:v4-pro")
    return {
      language_code: code + "-IN",
      model,
      speaker:
        process.env["SARVAM_PRO_SPEAKER_" + code.toUpperCase()] ||
        proVoices[code] ||
        "aparna_en_companion",
      pace: 1,
      pitch: 0,
      loudness: 1,
      output_audio_codec: "wav",
      speech_sample_rate: 22050,
    };
  const speaker =
    process.env["SARVAM_SPEAKER_" + code.toUpperCase()] ||
    (code === "hi" && process.env.SARVAM_SPEAKER) ||
    (model === "bulbul:v3" ? "ishita" : personas[code]);
  return {
    language_code: code + "-IN",
    model,
    speaker,
    pace: 1,
    pitch: 0,
    loudness: 1,
    temperature: 0.6,
    output_audio_codec: "wav",
    speech_sample_rate: 22050,
    enable_preprocessing: false,
  };
}
export function validateAudio(buf: Buffer) {
  if (
    buf.length <= 44 ||
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WAVE" ||
    buf.indexOf("data") < 12
  )
    throw new AppError(
      "The recording was empty or unreadable. Please retry.",
      502,
    );
  return buf;
}
const dir = ".cache/speech";
export function clipPath(id: string) {
  if (
    ["payment", "rail", "city"].includes(id) ||
    /^lang-(hi|ta|bn|te|kn|mr|gu|ml|pa|od)$/.test(id)
  )
    return ".cache/samples/" + id + ".wav";
  if (!/^[a-f0-9]{64}$/.test(id)) throw new AppError("Unknown recording.", 404);
  return dir + "/" + id + ".wav";
}
const pending = new Map<string, Promise<Clip>>();

async function generate(
  id: string,
  text: string,
  options: ReturnType<typeof settings>,
): Promise<Clip> {
  const filename = clipPath(id);
  try {
    const meta = JSON.parse(await readFile(filename + ".json", "utf8"));
    validateAudio(await readFile(filename));
    return meta;
  } catch {
    /* The first request for these settings needs synthesis. */
  }
  if (!hasKey())
    throw new AppError("Set SARVAM_API_KEY to generate new speech.");
  const start = Date.now();
  const data = await bulbul(text, options);
  const wav = validateAudio(Buffer.from(data.audios?.[0] || "", "base64"));
  const clip: Clip = {
    id,
    model: options.model,
    speaker: options.speaker,
    source: "api",
    settings: options,
    warnings: data.warnings?.length ? data.warnings : undefined,
    requestId: data.request_id ?? undefined,
    ms: Date.now() - start,
  };
  await mkdir(dir, { recursive: true });
  const temp = filename + randomUUID();
  await writeFile(temp, wav);
  await rename(temp, filename);
  await writeFile(filename + ".json", JSON.stringify(clip));
  return clip;
}
export async function synthesize(
  text: string,
  options: ReturnType<typeof settings>,
) {
  const id = createHash("sha256")
    .update(JSON.stringify({ text, options }))
    .digest("hex");
  if (!pending.has(id))
    pending.set(
      id,
      generate(id, text, options).finally(() => pending.delete(id)),
    );
  return pending.get(id)!;
}
// Only missing Pro entitlement should trigger a second model request.
const access = globalThis as typeof globalThis & { kaansenProRetryAt?: number };
export async function speakRound(text: string, code: string) {
  const options = settings(code);
  if (
    options.model !== "bulbul:v4-pro" ||
    Date.now() >= (access.kaansenProRetryAt ?? 0)
  ) {
    try {
      return { options, clip: await synthesize(text, options) };
    } catch (error) {
      if (!(error instanceof ProAccessError)) throw error;
      access.kaansenProRetryAt = Date.now() + 3600000;
    }
  }
  const flash = settings(code, "bulbul:v4-flash");
  const clip = await synthesize(text, flash);
  return { options: flash, clip: { ...clip, proUnavailable: true } };
}
export async function published(s: Scenario): Promise<Clip> {
  const id = s.kind === "language" ? "lang-" + s.code : s.kind;
  try {
    validateAudio(await readFile(clipPath(id)));
  } catch {
    throw new AppError(
      "Sample audio is missing. Run npm run samples or configure Sarvam.",
    );
  }
  return {
    id,
    source: "sample",
    speaker: s.speaker,
    model: s.kind === "language" ? "Bulbul v3" : "Bulbul v4",
    ms: null,
  };
}
