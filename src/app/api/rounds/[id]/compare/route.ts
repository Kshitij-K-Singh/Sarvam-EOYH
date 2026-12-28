import { respond, compare, review } from "@/lib/game";
export function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(async () => {
    const { id } = await params;
    await compare(id);
    return review(id);
  });
}
