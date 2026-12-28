import { z } from "zod";
import { deliveries } from "@/lib/types";
import { renderPro, requireRoundOwner } from "@/lib/game";
import { readJson, write } from "@/lib/api";

export function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return write(req, async (player) => {
    const { id } = await params;
    requireRoundOwner(id, player);
    const { delivery } = z
      .object({ delivery: z.enum(deliveries) })
      .parse(await readJson(req));
    return renderPro(id, delivery);
  });
}
