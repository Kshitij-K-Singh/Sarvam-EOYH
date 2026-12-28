import { isIP } from "node:net";
import { AppError } from "./errors";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const maxBuckets = 10_000;
type Limit = { key: string; count: number; window: number };
type Bucket = { times: number[]; expires: number };
const host = globalThis as typeof globalThis & {
  kaansenLimits?: { buckets: Map<string, Bucket>; sweepAt: number };
};
const state = (host.kaansenLimits ??= { buckets: new Map(), sweepAt: 0 });

function reserve(limits: Limit[], message: string) {
  const now = Date.now();
  if (now >= state.sweepAt) {
    for (const [key, bucket] of state.buckets)
      if (bucket.expires <= now) state.buckets.delete(key);
    state.sweepAt = now + minute;
  }

  let retryAt = now;
  let newBuckets = 0;
  const checked = limits.map(({ key, count, window }) => {
    const existing = state.buckets.get(key);
    const times = existing?.times ?? [];
    if (!existing) newBuckets++;
    while (times.length && times[0] <= now - window) times.shift();
    if (times.length >= count)
      retryAt = Math.max(retryAt, times[times.length - count] + window);
    return { key, times, expires: now + window };
  });
  if (retryAt > now)
    throw new AppError(message, 429, Math.ceil((retryAt - now) / 1000));
  if (newBuckets && state.buckets.size + newBuckets > maxBuckets)
    throw new AppError(message, 429, Math.ceil((state.sweepAt - now) / 1000));

  for (const { key, times, expires } of checked) {
    times.push(now);
    state.buckets.set(key, { times, expires });
  }
}

function setting(value: string | undefined, fallback: number, minimum = 1) {
  const number = Number(value);
  return value?.trim() && Number.isSafeInteger(number) && number >= minimum
    ? number
    : fallback;
}

function clientAddress(request: Request) {
  const header = process.env.KAANSEN_TRUSTED_IP_HEADER?.trim();
  const address = header ? request.headers.get(header)?.trim() : undefined;
  if (!address) return "shared";
  if (isIP(address) === 4) return address;
  if (isIP(address) !== 6 || address.includes("%")) return "shared";
  const ipv6 = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const mapped = /^::ffff:([\da-f]+):([\da-f]+)$/.exec(ipv6);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join(".");
  }
  // Treat temporary IPv6 addresses in the same /64 as the same client network.
  const [left, right] = ipv6.split("::");
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  return [
    ...head,
    ...Array<string>(8 - head.length - tail.length).fill("0"),
    ...tail,
  ]
    .slice(0, 4)
    .join(":");
}

export function limitRequest(
  request: Request,
  group: "read" | "write",
  player?: string,
) {
  const limits = [
    {
      key: `${group}:address:${clientAddress(request)}`,
      count:
        group === "read"
          ? 240
          : setting(process.env.KAANSEN_REQUESTS_PER_IP_PER_MINUTE, 60),
      window: minute,
    },
  ];
  if (player && group === "write")
    limits.push({
      key: `write:player:${player}`,
      count: setting(process.env.KAANSEN_REQUESTS_PER_PLAYER_PER_MINUTE, 18),
      window: minute,
    });
  reserve(limits, "Too many requests. Please wait before trying again.");
}

export function reserveSarvamCall() {
  const hourly = setting(process.env.SARVAM_REQUESTS_PER_HOUR, 180, 0);
  const daily = setting(process.env.SARVAM_REQUESTS_PER_DAY, 300, 0);
  if (!hourly || !daily)
    throw new AppError(
      "Live requests are disabled. Play samples instead.",
      429,
    );
  reserve(
    [
      { key: "sarvam:hour", count: hourly, window: hour },
      { key: "sarvam:day", count: daily, window: day },
    ],
    "Live request limit reached. Play samples or try again later.",
  );
}
