import { fetch, EnvHttpProxyAgent, FormData } from "undici";
import { z } from "zod";
import type { Analysis, Difficulty, Round, Result } from "./types";
import { fingerprint } from "./mix.mjs";

export class AppError extends Error {
  constructor(
    message: string,
    public status = 503,
  ) {
    super(message);
  }
}
export class ProAccessError extends AppError {}
const apiKey = () =>
  process.env.SARVAM_API_KEY?.trim() || process.env.sarvam?.trim();
export const hasKey = () => Boolean(apiKey());
// Keep the credential and the usage guard entirely on the server.
const server = globalThis as typeof globalThis & { kaansenCalls?: number[] };
function reserveCall() {
  const limit = Number(process.env.SARVAM_REQUESTS_PER_HOUR ?? 180);
  const now = Date.now();
  const calls = (server.kaansenCalls ??= []);
  while (calls.length && calls[0] <= now - 3600000) calls.shift();
  if (
    calls.length >= (Number.isSafeInteger(limit) && limit >= 0 ? limit : 180)
  ) {
    throw new AppError(
      "Live request limit reached. Play samples or try again later.",
      429,
    );
  }
  calls.push(now);
}
let proxy: EnvHttpProxyAgent | undefined;
async function call(
  endpoint: string,
  body: object,
  product: string,
  timeout = 32000,
) {
  if (!hasKey())
    throw new AppError(
      "Configure SARVAM_API_KEY on the server to use " + product + ".",
    );
  reserveCall();
  const multipart = body instanceof FormData;
  const res = await fetch("https://api.sarvam.ai/" + endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      "api-subscription-key": apiKey()!,
      ...(multipart ? {} : { "content-type": "application/json" }),
    },
    body: multipart ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
    dispatcher: (proxy ??= new EnvHttpProxyAgent()),
  }).catch(() => {
    throw new AppError(
      "Could not reach " + product + ". Check the connection and retry.",
      504,
    );
  });
  if (!res.ok) {
    await res.body?.cancel();
    if (product === "Bulbul v4 Pro" && res.status === 422)
      throw new ProAccessError(
        "Pro access is limited. Ask Sarvam to enable Bulbul v4 Pro for this account.",
        422,
      );
    const reasons: Record<number, string> = {
      401: "Check your Sarvam API key.",
      403: "Check your Sarvam API key and model access.",
      402: "Sarvam credits exhausted.",
      429: "Service busy. Wait before retrying.",
      400: "Check the selected model, speaker and language.",
      422: "The service rejected these settings.",
    };
    throw new AppError(
      product +
        " · " +
        (reasons[res.status] || "Service unavailable. Try again."),
      res.status === 429 ? 429 : 502,
    );
  }
  return res.json() as Promise<unknown>;
}
export async function bulbul(text: string, options: { model: string }) {
  const pro = options.model === "bulbul:v4-pro";
  if (pro && Array.from(text).length > 500)
    throw new AppError(
      "Bulbul v4 Pro accepts up to 500 characters including tags.",
      400,
    );
  return z
    .object({
      audios: z.array(z.string()).min(1),
      warnings: z.array(z.unknown()).nullish(),
      request_id: z.string().nullish(),
    })
    .parse(
      await call(
        "text-to-speech",
        { ...options, text },
        pro ? "Bulbul v4 Pro" : "Bulbul",
        pro ? 90000 : 32000,
      ),
    );
}
async function chat(system: string, input: object, json = false) {
  const reply = z
    .object({
      choices: z
        .array(z.object({ message: z.object({ content: z.string() }) }))
        .min(1),
    })
    .parse(
      await call(
        "v2/chat/completions",
        {
          model: "sarvam-105b",
          messages: [
            { role: "system", content: system },
            { role: "user", content: JSON.stringify(input) },
          ],
          ...(json ? { response_format: { type: "json_object" } } : {}),
          reasoning_effort: "low",
          temperature: 0.5,
          max_tokens: 1400,
        },
        "Sarvam 105B",
      ),
    );
  return reply.choices[0].message.content
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, "");
}
const translations = new Map<string, Promise<string>>();
export function translate(text: string, code: string) {
  const key = JSON.stringify([text, code]);
  const cached = translations.get(key);
  if (cached) return cached;
  if (translations.size >= 128)
    translations.delete(translations.keys().next().value!);
  const pending = translateLine(text, code).catch((err) => {
    translations.delete(key);
    throw err;
  });
  translations.set(key, pending);
  return pending;
}
async function translateLine(text: string, code: string) {
  const data = await call(
    "translate",
    {
      model: "sarvam-translate:v1",
      input: text,
      source_language_code: "en-IN",
      target_language_code: code + "-IN",
      numerals_format: "international",
    },
    "Sarvam Translate",
  );
  return z
    .object({ translated_text: z.string().trim().min(1).max(350) })
    .parse(data).translated_text;
}
export async function challenge(
  theme: string,
  difficulty: Difficulty,
  number: number,
  language: string,
) {
  const prompt =
    'Create a fictional listening game in English. Return only a JSON object {"line":"...","choices":[three integers]}. The line is a natural, short spoken announcement about the given theme, under 20 words. Use the supplied positive integer exactly once as digits without commas. No other numbers, no private details, no links. For a payment include the word rupees. The three wrong choices must be different positive integers, different from the target. For train seats and cups, use choices from 1 through 99. Make them widely separated for easy, similar sounding for close, and easily confused transpositions or close neighbours for expert.';
  try {
    const raw = await chat(
      prompt,
      { theme, difficulty, number, listenerLanguage: language },
      true,
    );
    const parsed = JSON.parse(raw);
    const { line, choices } = z
      .object({
        line: z.string().trim().min(6).max(160),
        choices: z.array(z.coerce.number().int()),
      })
      .parse(parsed);
    if (
      line
        .replace(/(?<=\d),(?=\d)/g, "")
        .match(/\d+/g)
        ?.join("|") !== String(number) ||
      /https?:|@/i.test(line)
    )
      throw Error("validation");
    const max = theme.includes("payment") ? 99999 : 99;
    const offsets =
      difficulty === "easy"
        ? [15, -7, 17, -13, 23, -4]
        : difficulty === "close"
          ? [3, -4, 6, -2]
          : [1, -1, 2, -2];
    const alternatives = Array.from(
      new Set(
        [...choices, ...offsets.map((x) => number + x)].filter(
          (x) => x > 0 && x <= max && x !== number,
        ),
      ),
    ).slice(0, 3);
    return { line, choices: alternatives };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError(
      "The generated challenge failed the number check. Try another one.",
      502,
    );
  }
}
export async function words(script: string, code: string) {
  const value = script.match(/\d(?:[\d,]*\d)?/)?.[0];
  if (!value) throw new AppError("No numeric expression available.", 400);
  const phrase = await chat(
    "Write the supplied integer in words in the requested Indian language and native script. Return only the number words. No punctuation or currency.",
    { integer: value.replaceAll(",", ""), language: code + "-IN" },
  );
  if (!/^[\p{L}\p{M} \u200c\u200d-]{1,110}$/u.test(phrase))
    throw new AppError(
      "Could not prepare a words-only variant. Please retry.",
      502,
    );
  return script.replace(value, phrase);
}
export async function recognize(
  audio: Buffer,
  round: Round,
  result: Result,
): Promise<Analysis> {
  const data = new FormData();
  data.set(
    "file",
    new Blob([new Uint8Array(audio)], { type: "audio/wav" }),
    "listening-test.wav",
  );
  data.set("model", "saaras:v4");
  data.set("mode", "transcribe");
  if (round.kind !== "language") data.set("language_code", result.code + "-IN");
  const raw = z
    .object({
      transcript: z.string(),
      language_code: z.string().nullish(),
      request_id: z.string().nullish(),
    })
    .parse(await call("speech-to-text", data, "Saaras"));
  const base = {
    model: "Saaras v4",
    language: raw.language_code ?? undefined,
    transcript: raw.transcript,
    requestId: raw.request_id ?? undefined,
    audioHash: fingerprint(audio),
  };
  const criteria = Object.fromEntries(
    round.choices.map((q, i) => ["option" + i, q]),
  );
  const context = {
    transcript: raw.transcript,
    detectedLanguage: raw.language_code,
    question: round.question,
  };
  const problem = {
    match: "Same meaning, including number formatting and code-switching",
    number: "Different numeric value",
    missing: "Critical detail was omitted",
    entity: "A name, place or other entity changed",
    language: "Language mismatch",
    unclear: "Ambiguous or insufficient evidence",
  };
  // The recognizer never receives the intended script. Separate extraction from diagnosis to avoid leaking the key.
  const decide = async (
    state: object,
    instructions: string,
    criteria: Record<string, string>,
  ) => {
    const r = await call(
      "v2/systemone",
      {
        model: "sarvam-prism",
        state,
        questions: { pick: { type: "choice", instructions, criteria } },
      },
      "Sarvam Prism",
    );
    const pick = z
      .object({
        answers: z.object({
          pick: z.object({
            choice: z.string(),
            probabilities: z.record(z.string(), z.number()),
          }),
        }),
      })
      .parse(r).answers.pick;
    if (!Object.hasOwn(criteria, pick.choice))
      throw new AppError("Unrecognized Prism decision.");
    return pick;
  };
  let heard: string | null = null;
  try {
    const pick = await decide(
      context,
      "Which option answers the question based ONLY on this transcript or detected language? Match spoken forms and digits across scripts. Choose unknown if missing.",
      { ...criteria, unknown: "No clear option matches" },
    );
    heard = criteria[pick.choice] ?? null;
    const category = await decide(
      {
        ...context,
        script: result.script,
        target: round.choices[result.answer],
        heard,
      },
      "Compare the intended line with the transcription for the requested detail. Ignore stylistic changes. Identify the main discrepancy.",
      problem,
    );
    const issue = problem[category.choice as keyof typeof problem];
    const reason = await chat(
      "Write one short plain English listening observation under 26 words for a human reviewer. Compare the intended detail and transcript. Do not infer blame or invent audio characteristics. Return one sentence only.",
      { ...context, target: round.choices[result.answer], heard, issue },
    ).catch(() => issue);
    return {
      ...base,
      heard,
      issue,
      reason: reason.slice(0, 260),
      classifier: "Sarvam Prism",
      confidence: category.probabilities[category.choice],
    };
  } catch (e) {
    return {
      ...base,
      heard,
      issue: "Review transcript",
      reason:
        e instanceof AppError
          ? e.message
          : "Prism could not classify this transcript.",
    };
  }
}
