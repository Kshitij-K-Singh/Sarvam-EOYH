import { expect, test, vi, afterEach } from "vitest";
import { readFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fetch } from "undici";
import {
  answer,
  compare,
  start,
  startInput,
  answerInput,
} from "../src/lib/game";
import {
  synthesize,
  validateAudio,
  clipPath,
  settings,
} from "../src/lib/speech";
import { live } from "../src/lib/scenarios";
vi.mock("undici", async (importActual) => ({
  ...(await importActual<typeof import("undici")>()),
  fetch: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
test("answer lock, no advance reveal and published clip boundary", async () => {
  const round = await start({ index: 0, samples: true });
  expect(round).not.toHaveProperty("answer");
  expect(round).not.toHaveProperty("script");
  await expect(compare(round.id)).rejects.toThrow(/answer/);
  const result = answer(round.id, { chosen: 0, replays: 3 });
  expect(result.answer).toBe(2);
  expect(answer(round.id, { chosen: 2, replays: 0 })).toEqual(result);
  await expect(compare(round.id)).rejects.toThrow(/live Sarvam/);
  expect(fetch).not.toHaveBeenCalled();
});
test("only known scenarios, choices and WAV files", () => {
  expect(startInput.safeParse({ index: 3 }).success).toBe(false);
  expect(answerInput.safeParse({ chosen: 4, replays: -1 }).success).toBe(false);
  expect(() => clipPath("../.env")).toThrow();
  expect(() => validateAudio(Buffer.alloc(100))).toThrow();
});
test("live contract, caching and one-variable comparison", async () => {
  vi.stubEnv("SARVAM_API_KEY", "test-credential");
  vi.stubEnv("SARVAM_SPEAKER", "test-" + randomUUID());
  const audio = await readFile(clipPath("payment"));
  vi.mocked(fetch).mockResolvedValue({
    ok: true,
    json: async () => ({
      audios: [audio.toString("base64")],
      request_id: "test-id",
    }),
  } as Awaited<ReturnType<typeof fetch>>);
  const round = await start({ index: 0 });
  expect(round.clip.source).toBe("api");
  answer(round.id, { chosen: 2, replays: 0 });
  const second = await compare(round.id);
  const duplicate = await synthesize(live[0].script, settings());
  expect(duplicate.id).toBe(round.clip.id);
  expect(fetch).toHaveBeenCalledTimes(2);
  const calls = vi.mocked(fetch).mock.calls;
  expect(calls[0][0]).toBe("https://api.sarvam.ai/text-to-speech");
  expect(calls[0][1]?.headers).toMatchObject({
    "api-subscription-key": "test-credential",
  });
  const [a, b] = calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(a.text).toContain("₹1,111");
  expect(b.text).toContain("एक हज़ार");
  expect({ ...a, text: b.text }).toEqual(b);
  expect(JSON.stringify(round)).not.toContain("test-credential");
  for (const clip of [round.clip, second]) {
    const name = clipPath(clip.id);
    expect(await readFile(name)).toEqual(audio);
    await rm(name);
    await rm(name + ".json");
  }
});
test.each([
  [403, /key/],
  [402, /credits/],
  [429, /busy/],
])("handles HTTP %i", async (status, pattern) => {
  vi.stubEnv("SARVAM_API_KEY", "test");
  vi.mocked(fetch).mockResolvedValue({ ok: false, status } as Awaited<
    ReturnType<typeof fetch>
  >);
  await expect(synthesize(randomUUID(), settings())).rejects.toThrow(pattern);
});
test("opt-in storage requires an answer, explicit consent and server configuration", async () => {
  const { save } = await import("../src/lib/reports");
  const { review } = await import("../src/lib/game");
  vi.stubEnv("SUPABASE_URL", "");
  const round = await start({ index: 0, samples: true, shuffle: true });
  expect(() => review(round.id)).toThrow(/answer/);
  const choice = round.choices.indexOf("₹12,450");
  expect(answer(round.id, { chosen: choice, replays: 0 }).answer).toBe(choice);
  const report = review(round.id);
  await expect(save(report, { consent: true, notes: "" })).rejects.toThrow(
    /disabled/,
  );
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  await expect(save(report, { consent: false, notes: "" })).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  vi.mocked(fetch).mockResolvedValue({ ok: true } as Awaited<
    ReturnType<typeof fetch>
  >);
  await save(report, { consent: true, notes: "clear" });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(
    JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)).notes,
  ).toBe("clear");
});
