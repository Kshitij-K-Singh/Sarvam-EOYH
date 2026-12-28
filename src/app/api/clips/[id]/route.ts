import { readFile } from "node:fs/promises";
import { clipPath } from "@/lib/speech";
import { mixSchema, resolveId } from "@/lib/game";
import { mix } from "@/lib/mix.mjs";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const query = new URL(req.url).searchParams;
    const { scene, level } = mixSchema.parse({
      scene: query.get("scene") ?? "quiet",
      level: Number(query.get("level") ?? 0),
    });
    const audio = await readFile(clipPath(resolveId((await params).id)));
    const data = await mix(audio, scene, level);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
