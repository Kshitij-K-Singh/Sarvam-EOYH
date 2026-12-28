import { respond, answer, answerInput } from "@/lib/game";
export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(async () =>
    answer((await params).id, answerInput.parse(await req.json())),
  );
}
