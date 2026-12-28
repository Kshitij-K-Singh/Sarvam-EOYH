import { requireRoundOwner, review, shareReport } from "@/lib/game";
import { getPlayer, readJson, respond, write } from "@/lib/api";
import { limitRequest } from "@/lib/limits";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, { params }: Context) {
  return respond(async () => {
    limitRequest(req, "read");
    const { id } = await params;
    requireRoundOwner(id, getPlayer(req));
    return review(id);
  });
}
export function POST(req: Request, { params }: Context) {
  return write(req, async (player) => {
    const { id } = await params;
    requireRoundOwner(id, player);
    return shareReport(id, await readJson(req));
  });
}
