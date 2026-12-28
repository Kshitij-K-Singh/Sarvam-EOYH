import { answer, answerInput, requireRoundOwner } from "@/lib/game";
import { readJson, write } from "@/lib/api";
export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return write(req, async (player) => {
    const { id } = await params;
    requireRoundOwner(id, player);
    return answer(id, answerInput.parse(await readJson(req)));
  });
}
