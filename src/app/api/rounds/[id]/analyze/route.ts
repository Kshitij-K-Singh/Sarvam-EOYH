import { analyze, requireRoundOwner } from "@/lib/game";
import { readJson, write } from "@/lib/api";
export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return write(req, async (player) => {
    const { id } = await params;
    requireRoundOwner(id, player);
    if (req.body) await readJson(req);
    return analyze(id);
  });
}
