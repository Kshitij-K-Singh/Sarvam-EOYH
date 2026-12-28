import { respond, analyze } from "@/lib/game";
export function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(async () => analyze((await params).id));
}
