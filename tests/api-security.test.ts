import { randomUUID } from "node:crypto";
import { fetch } from "undici";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as getClip } from "../src/app/api/clips/[id]/route";
import {
  GET as getReport,
  POST as saveReport,
} from "../src/app/api/reports/[id]/route";
import { POST as analyzeRound } from "../src/app/api/rounds/[id]/analyze/route";
import { POST as answerRound } from "../src/app/api/rounds/[id]/answer/route";
import { POST as compareRound } from "../src/app/api/rounds/[id]/compare/route";
import { POST as renderPro } from "../src/app/api/rounds/[id]/pro/route";
import {
  GET as getStatus,
  POST as createRound,
} from "../src/app/api/rounds/route";
import { bulbul, translate } from "../src/lib/provider";

vi.mock("undici", async (importActual) => ({
  ...(await importActual<typeof import("undici")>()),
  fetch: vi.fn(),
}));

const minute = 60_000;
const day = 24 * 60 * minute;
let time = Date.now();
beforeEach(() => {
  time += 2 * day;
  vi.spyOn(Date, "now").mockImplementation(() => time);
  vi.stubEnv("KAANSEN_TRUSTED_IP_HEADER", "");
  vi.stubEnv("KAANSEN_REQUESTS_PER_PLAYER_PER_MINUTE", "18");
  vi.stubEnv("KAANSEN_REQUESTS_PER_IP_PER_MINUTE", "60");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

function post(body: object, headers?: HeadersInit) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Content-Type", "application/json");
  return new Request("https://kaansen.example/api/rounds", {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify(body),
  });
}

async function openRound(
  input: { index: number; samples: boolean; mode?: "league" } = {
    index: 0,
    samples: true,
  },
) {
  const response = await createRound(post(input));
  expect(response.status).toBe(200);
  const cookie = response.headers.get("set-cookie")!;
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Strict");
  const { id } = await response.json();
  return {
    context: { params: Promise.resolve({ id }) },
    cookie: cookie.split(";")[0],
  };
}

test("writes share a player quota, recover after the window and leave other players able to play", async () => {
  vi.stubEnv("KAANSEN_REQUESTS_PER_PLAYER_PER_MINUTE", "2");
  const { context, cookie } = await openRound();
  const headers = { cookie };
  const attempts = await Promise.all([
    answerRound(post({ chosen: 2, replays: 0 }, headers), context),
    createRound(post({ index: 1, samples: true }, headers)),
  ]);
  expect(attempts.map((response) => response.status).sort()).toEqual([
    200, 429,
  ]);
  const limited = attempts.find((response) => response.status === 429)!;
  expect(limited.headers.get("retry-after")).toBe("60");
  expect(limited.headers.get("cache-control")).toBe("no-store");
  await openRound();
  time += minute;
  expect(
    (await answerRound(post({ chosen: 2, replays: 0 }, headers), context))
      .status,
  ).toBe(200);
  expect(fetch).not.toHaveBeenCalled();
});

test("the fallback address budget survives cookie changes and ignores untrusted forwarding headers", async () => {
  vi.stubEnv("KAANSEN_REQUESTS_PER_IP_PER_MINUTE", "1");
  await openRound();
  const limited = await createRound(
    post(
      { index: 1, samples: true },
      {
        "X-Forwarded-For": "192.0.2.12",
      },
    ),
  );
  expect(limited.status).toBe(429);
});

test("status initializes a session before concurrent round requests complete", async () => {
  const status = getStatus(new Request("https://kaansen.example/api/rounds"));
  const cookie = status.headers.get("set-cookie")!.split(";")[0];
  const headers = { cookie };
  const rounds = await Promise.all(
    [0, 1].map((index) => createRound(post({ index, samples: true }, headers))),
  );
  for (const round of rounds) {
    expect(round.status).toBe(200);
    expect(round.headers.has("set-cookie")).toBe(false);
    const { id } = await round.json();
    const context = { params: Promise.resolve({ id }) };
    expect(
      (await answerRound(post({ chosen: 2, replays: 0 }, headers), context))
        .status,
    ).toBe(200);
  }
});

test("a trusted proxy header groups IPv6 clients by /64", async () => {
  vi.stubEnv("KAANSEN_TRUSTED_IP_HEADER", "x-kaansen-client-ip");
  vi.stubEnv("KAANSEN_REQUESTS_PER_IP_PER_MINUTE", "1");
  const create = (address: string) =>
    createRound(
      post(
        { index: 0, samples: true },
        {
          "x-kaansen-client-ip": address,
        },
      ),
    );
  expect((await create("2001:db8:1234::1")).status).toBe(200);
  expect((await create("2001:0db8:1234:0:1::2")).status).toBe(429);
  expect((await create("2001:db8:1234:1::2")).status).toBe(200);
});

test("only the owning player can access a round, its blind clip and its report", async () => {
  const { context, cookie } = await openRound({
    index: 0,
    samples: true,
    mode: "league",
  });
  const other = await openRound();
  const answer = { chosen: 2, replays: 0 };
  const headers = { cookie: other.cookie };
  expect((await answerRound(post(answer, headers), context)).status).toBe(410);
  expect((await analyzeRound(post({}, headers), context)).status).toBe(410);
  expect((await compareRound(post({}, headers), context)).status).toBe(410);
  expect(
    (await renderPro(post({ delivery: "happy" }, headers), context)).status,
  ).toBe(410);
  expect(
    (await saveReport(post({ consent: true, notes: "" }, headers), context))
      .status,
  ).toBe(410);
  expect((await answerRound(post(answer, { cookie }), context)).status).toBe(
    200,
  );

  const { id } = await context.params;
  const get = (path: string, session: string) =>
    new Request(`https://kaansen.example/api/${path}/${id}`, {
      headers: { cookie: session },
    });
  expect((await getReport(get("reports", other.cookie), context)).status).toBe(
    410,
  );
  expect((await getReport(get("reports", cookie), context)).status).toBe(200);
  expect((await getClip(get("clips", other.cookie), context)).status).toBe(404);
  expect((await getClip(get("clips", cookie), context)).status).toBe(200);
});

test("cross-origin writes and oversized JSON are rejected before round creation", async () => {
  expect(
    (await createRound(post({ index: 0 }, { "Sec-Fetch-Site": "same-site" })))
      .status,
  ).toBe(403);
  expect(
    (
      await createRound(
        post({ index: 0 }, { Origin: "https://elsewhere.example" }),
      )
    ).status,
  ).toBe(403);
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"index":0,"extra":"'));
      controller.enqueue(new Uint8Array(8200).fill(97));
      controller.close();
    },
  });
  const request = new Request("https://kaansen.example/api/rounds", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    duplex: "half",
  } as RequestInit);
  expect((await createRound(request)).status).toBe(413);
  expect(fetch).not.toHaveBeenCalled();
});

test("only one storage write is made when an owner retries a consented report", async () => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.mocked(fetch).mockResolvedValue({ ok: true } as Awaited<
    ReturnType<typeof fetch>
  >);
  const { context, cookie } = await openRound();
  expect(
    (await answerRound(post({ chosen: 2, replays: 0 }, { cookie }), context))
      .status,
  ).toBe(200);
  const submit = (consent: boolean) =>
    saveReport(post({ consent, notes: "Review" }, { cookie }), context);
  const results = await Promise.all([submit(true), submit(true)]);
  expect(results.map((response) => response.status)).toEqual([200, 200]);
  expect((await submit(false)).status).toBe(400);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("outbound attempts are capped across operations by both the hourly and daily budgets", async () => {
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.stubEnv("SARVAM_REQUESTS_PER_HOUR", "1");
  vi.stubEnv("SARVAM_REQUESTS_PER_DAY", "2");
  vi.mocked(fetch).mockResolvedValue({ ok: false, status: 502 } as Awaited<
    ReturnType<typeof fetch>
  >);
  const speak = () => bulbul(randomUUID(), { model: "bulbul:v4-flash" });
  await expect(speak()).rejects.toMatchObject({ status: 502 });
  await expect(speak()).rejects.toMatchObject({
    status: 429,
    retryAfter: 3600,
  });
  time += 60 * minute;
  await expect(translate("Budget test", "hi")).rejects.toMatchObject({
    status: 502,
  });
  await expect(speak()).rejects.toMatchObject({
    status: 429,
    retryAfter: 82800,
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  time += 23 * 60 * minute;
  await expect(speak()).rejects.toMatchObject({ status: 502 });
  expect(fetch).toHaveBeenCalledTimes(3);
});
