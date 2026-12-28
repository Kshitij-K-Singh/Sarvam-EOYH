import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { sample, live, type Scenario } from "./scenarios";
import { enabled } from "./reports";
import {
  languages,
  type Analysis,
  type Clip,
  type Result,
  type Round,
  type Review,
  type Delivery,
} from "./types";
import {
  AppError,
  hasKey,
  published,
  speakRound,
  settings,
  synthesize,
  clipPath,
} from "./speech";
import { words, recognize } from "./provider";
import { mix } from "./mix.mjs";
import { league, practice, createChallenge, shuffle } from "./decks";
import { offline } from "./baseline";

type Session = {
  scenario: Scenario;
  options: ReturnType<typeof settings>;
  expires: number;
  result?: Result;
  round: Round;
  comparison?: Clip;
  analysis?: Analysis;
  pending?: Promise<Analysis>;
  variant?: Promise<Clip>;
  pro?: Review["pro"];
};
const host = globalThis as typeof globalThis & {
  kaansenSessions?: Map<string, Session>;
};
const sessions = (host.kaansenSessions ??= new Map<string, Session>());
export const startInput = z
  .object({
    index: z.number().int().min(0).max(9),
    samples: z.boolean().optional(),
    shuffle: z.boolean().optional(),
    mode: z.enum(["classic", "studio", "league"]).optional(),
    lang: z.enum(languages.map((l) => l[0])).optional(),
    first: z.number().int().min(0).max(2).optional(),
    difficulty: z.enum(["easy", "close", "expert"]).optional(),
    seed: z.string().max(72).optional(),
  })
  .refine((input) => input.mode === "league" || input.index < 3);
const scene = z.enum(["quiet", "market", "station", "traffic"]);
const level = z.union([
  z.literal(0),
  z.literal(25),
  z.literal(50),
  z.literal(75),
  z.literal(100),
]);
export const mixSchema = z
  .object({ scene, level })
  .refine((x) => (x.scene === "quiet") === (x.level === 0));
export const answerInput = z.object({
  chosen: z.number().int().min(0).max(3),
  replays: z.number().int().min(0).max(100000),
  scene: scene.optional(),
  level: level.optional(),
  elapsed: z.number().int().min(0).max(3600000).optional(),
});
export async function start(input: z.infer<typeof startInput>): Promise<Round> {
  const online = hasKey() && !input.samples;
  const mode = input.mode ?? "classic";
  if (mode !== "league" && input.index > 2)
    throw new AppError("Unknown round.", 400);
  const difficulty = input.difficulty ?? "close";
  const i = (input.index + (input.first ?? 0)) % 3;
  let original: Scenario;
  if (mode === "league")
    original = await league(input.index, input.seed ?? "demo", online);
  else if (mode === "studio")
    original = online
      ? await createChallenge(i, input.lang ?? "hi", difficulty)
      : practice(i, difficulty);
  else original = (online ? live : sample)[i];
  const choices =
    input.shuffle || mode !== "classic"
      ? shuffle(original.choices)
      : [...original.choices];
  const s = {
    ...original,
    choices,
    answer: choices.indexOf(original.choices[original.answer]),
  };
  const { options, clip } = online
    ? await speakRound(s.script, s.code ?? "hi")
    : { options: settings(s.code ?? "hi"), clip: await published(s) };
  const id = randomUUID();
  for (const [key, item] of sessions)
    if (item.expires <= Date.now() || sessions.size >= 1000)
      sessions.delete(key);
  const round: Round = {
    id,
    clip,
    mode,
    difficulty,
    canSave: enabled(),
    kind: s.kind,
    title: s.title,
    language: s.language,
    question: s.question,
    localQuestion: s.localQuestion,
    choices,
    generator: online
      ? mode === "studio"
        ? "Sarvam 105B + Translate"
        : mode === "league"
          ? "Sarvam Translate"
          : "Kaansen script"
      : mode === "studio"
        ? "Local challenge builder"
        : "Sarvam sample",
    canAnalyzeLive: online,
  };
  sessions.set(id, {
    scenario: s,
    options,
    round,
    expires: Date.now() + 3600000,
  });
  setTimeout(() => sessions.delete(id), 3600000).unref();
  // Blind rounds use a temporary handle so speaker and locale stay hidden.
  return s.kind === "language"
    ? {
        ...round,
        clip: { ...clip, id, settings: undefined, speaker: "Blind voice" },
      }
    : round;
}
function get(id: string) {
  const session = sessions.get(id);
  if (!session || session.expires <= Date.now())
    throw new AppError("This round expired. Start it again.", 410);
  return session;
}
export function resolveId(id: string) {
  return z.uuid().safeParse(id).success ? get(id).round.clip.id : id;
}
export function answer(id: string, input: z.infer<typeof answerInput>) {
  const session = get(id),
    s = session.scenario;
  const environment = mixSchema.parse({
    scene: input.scene ?? "quiet",
    level: input.level ?? 0,
  });
  if (s.kind === "language" && environment.scene !== "quiet")
    throw new AppError("League rounds use clean audio.", 400);
  return (session.result ??= {
    ...input,
    ...environment,
    answer: s.answer,
    script: s.script,
    alternative: s.alternative,
    code: s.code ?? (s.language === "English" ? "en" : "hi"),
  });
}
export async function compare(id: string): Promise<Clip> {
  const session = get(id);
  if (!session.result) throw new AppError("Choose an answer first.", 409);
  if (
    session.round.clip.source !== "api" ||
    session.scenario.kind === "language"
  )
    throw new AppError("Word variants require a live Sarvam round.", 409);
  if (session.comparison) return session.comparison;
  const result = session.result;
  return (session.variant ??= (async () => {
    const alternative =
      result.alternative || (await words(result.script, result.code));
    const clip = await synthesize(alternative, session.options);
    result.alternative = alternative;
    return (session.comparison = clip);
  })().finally(() => {
    session.variant = undefined;
  }));
}
export async function renderPro(id: string, delivery: Delivery) {
  const session = get(id);
  const { round, result } = review(id);
  if (round.clip.source !== "api")
    throw new AppError("Pro comparisons require a live round.", 409);
  if (round.clip.proUnavailable)
    throw new AppError("Pro is unavailable for this account.", 422);
  if (delivery === "neutral" && round.clip.model === "bulbul:v4-pro")
    return round.clip;
  const takes = (session.pro ??= {});
  if (takes[delivery]) return takes[delivery];
  const line =
    delivery === "neutral"
      ? result.script
      : "<" + delivery + ">" + result.script;
  const clip = await synthesize(line, settings(result.code, "bulbul:v4-pro"));
  takes[delivery] = clip;
  return clip;
}
export function review(id: string): Review {
  const { round, result, comparison, analysis, pro } = get(id);
  if (!result) throw new AppError("Choose an answer first.", 409);
  return { round, result, comparison, analysis, pro };
}
export async function analyze(id: string) {
  const session = get(id);
  const { round, result } = review(id);
  if (session.analysis) return session.analysis;
  return (session.pending ??= (async () => {
    const audio = await mix(
      await readFile(clipPath(round.clip.id)),
      result.scene,
      result.level,
    );
    return (session.analysis = round.canAnalyzeLive
      ? await recognize(audio, round, result)
      : offline(audio, round, result));
  })().finally(() => {
    session.pending = undefined;
  }));
}
export async function respond(fn: () => Promise<unknown>) {
  try {
    return Response.json(await fn(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    if (e instanceof AppError)
      return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof SyntaxError || e instanceof z.ZodError)
      return Response.json(
        { error: "Could not read the round or model response. Please retry." },
        { status: 400 },
      );
    return Response.json(
      { error: "The round could not be loaded. Try again." },
      { status: 500 },
    );
  }
}
