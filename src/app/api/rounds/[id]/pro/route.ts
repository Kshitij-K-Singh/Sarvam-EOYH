import { z } from "zod";
import { deliveries } from "@/lib/types";
import { respond, renderPro } from "@/lib/game";

export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(async () => {
    const { delivery } = z
      .object({ delivery: z.enum(deliveries) })
      .parse(await req.json());
    return renderPro((await params).id, delivery);
  });
}
