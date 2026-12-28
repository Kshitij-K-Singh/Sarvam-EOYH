import { respond, start, startInput } from "@/lib/game";
import { hasKey } from "@/lib/provider";
export function POST(req: Request) {
  return respond(async () => start(startInput.parse(await req.json())));
}
export function GET() {
  return Response.json(
    { live: hasKey() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
