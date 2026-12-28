import { review, respond } from "@/lib/game";
import { save } from "@/lib/reports";
type Context = { params: Promise<{ id: string }> };
export function GET(_: Request, { params }: Context) {
  return respond(async () => review((await params).id));
}
export function POST(request: Request, { params }: Context) {
  return respond(async () =>
    save(review((await params).id), await request.json()),
  );
}
