import { readFile } from "node:fs/promises";
import { z } from "zod";
import { fetch, EnvHttpProxyAgent } from "undici";
import type { Review } from "./types";
import { AppError, clipPath } from "./speech";
export const enabled = () =>
  !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const reportInput = z.object({
  consent: z.literal(true),
  notes: z.string().trim().max(1000),
});
let agent: EnvHttpProxyAgent | undefined;
export async function save(review: Review, input: unknown) {
  const { notes } = reportInput.parse(input);
  if (!enabled()) throw new AppError("Report sharing is disabled.", 403);
  const base = new URL(process.env.SUPABASE_URL!);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  async function send(path: string, body: string | Buffer) {
    const json = typeof body === "string";
    const response = await fetch(new URL(path, base), {
      method: "POST",
      redirect: "error",
      body,
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": json ? "application/json" : "audio/wav",
        ...(json
          ? { Prefer: "resolution=ignore-duplicates,return=minimal" }
          : { "x-upsert": "true" }),
      },
      signal: AbortSignal.timeout(12000),
      dispatcher: (agent ??= new EnvHttpProxyAgent()),
    });
    await response.body?.cancel();
    if (!response.ok)
      throw new AppError(
        "Could not save the report. Export a local copy instead.",
      );
  }
  for (const clip of [
    review.round.clip,
    review.comparison,
    ...Object.values(review.pro ?? {}),
  ]) {
    if (clip?.source === "api")
      await send(
        "/storage/v1/object/kaansen-clips/" + clip.id + ".wav",
        await readFile(clipPath(clip.id)),
      );
  }
  await send(
    "/rest/v1/kaansen_reports",
    JSON.stringify({ id: review.round.id, review, notes }),
  );
  return { saved: true };
}
