import { readFile } from "node:fs/promises";
import { z } from "zod";
import { clipPath } from "@/lib/speech";
import { mixSchema, requireRoundOwner } from "@/lib/game";
import { mix } from "@/lib/mix.mjs";
import { getPlayer, respond } from "@/lib/api";
import { limitRequest } from "@/lib/limits";

export function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(async () => {
    limitRequest(req, "read");
    try {
      const query = new URL(req.url).searchParams;
      const { scene, level } = mixSchema.parse({
        scene: query.get("scene") ?? "quiet",
        level: Number(query.get("level") ?? 0),
      });
      const { id } = await params;
      const blind = z.uuid().safeParse(id).success;
      const clipId = blind
        ? requireRoundOwner(id, getPlayer(req)).round.clip.id
        : id;
      const audio = await readFile(clipPath(clipId));
      const data = await mix(audio, scene, level);
      return new Response(new Uint8Array(data), {
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": blind ? "no-store" : "private, max-age=3600",
        },
      });
    } catch {
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }
  });
}
