import { compare, requireRoundOwner, review } from "@/lib/game";
import { readJson, write } from "@/lib/api";
export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return write(req, async (player) => {
    const { id } = await params;
    requireRoundOwner(id, player);
    if (req.body) await readJson(req);
    await compare(id);
    return review(id);
  });
}
