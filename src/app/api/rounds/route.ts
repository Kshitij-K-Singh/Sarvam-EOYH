import { start, startInput } from "@/lib/game";
import { playerStatus, readJson, write } from "@/lib/api";
import { hasKey } from "@/lib/provider";
export function POST(req: Request) {
  return write(
    req,
    async (player) => start(startInput.parse(await readJson(req)), player),
    true,
  );
}
export function GET(req: Request) {
  return playerStatus(req, hasKey());
}
