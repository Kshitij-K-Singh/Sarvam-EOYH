import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError } from "./errors";
import { limitRequest } from "./limits";

const privateHeaders = { "Cache-Control": "no-store" };
const maxJsonBytes = 8 * 1024;
const playerId = z.uuid();
const secure = process.env.NODE_ENV === "production";
const playerCookie = secure ? "__Host-kaansen-player" : "kaansen-player";

function setPlayer(response: Response, player: string) {
  response.headers.set(
    "Set-Cookie",
    `${playerCookie}=${player}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`,
  );
}

function crossOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  return (
    site === "cross-site" ||
    site === "same-site" ||
    (!site && origin !== null && origin !== new URL(request.url).origin)
  );
}

export function getPlayer(request: Request) {
  const value = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(playerCookie + "="))
    ?.slice(playerCookie.length + 1);
  return playerId.safeParse(value).data;
}

export function playerStatus(request: Request, live: boolean) {
  const response = Response.json({ live }, { headers: privateHeaders });
  if (!crossOrigin(request) && !getPlayer(request))
    setPlayer(response, randomUUID());
  return response;
}

export async function readJson(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new AppError("Send an application/json request body.", 415);
  if (Number(request.headers.get("content-length")) > maxJsonBytes)
    throw new AppError("Request body is too large.", 413);
  if (!request.body)
    throw new AppError("A JSON request body is required.", 400);

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    for (
      let chunk = await reader.read();
      !chunk.done;
      chunk = await reader.read()
    ) {
      size += chunk.value.byteLength;
      if (size > maxJsonBytes) {
        void reader.cancel().catch(() => {});
        throw new AppError("Request body is too large.", 413);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } finally {
    reader.releaseLock();
  }
}

export async function respond(fn: () => Promise<unknown>) {
  try {
    const body = await fn();
    return body instanceof Response
      ? body
      : Response.json(body, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof AppError) {
      const headers = new Headers(privateHeaders);
      if (error.retryAfter !== undefined)
        headers.set("Retry-After", String(error.retryAfter));
      return Response.json(
        { error: error.message },
        { status: error.status, headers },
      );
    }
    if (error instanceof SyntaxError || error instanceof z.ZodError)
      return Response.json(
        { error: "Could not read the round or model response. Please retry." },
        { status: 400, headers: privateHeaders },
      );
    return Response.json(
      { error: "The round could not be loaded. Try again." },
      { status: 500, headers: privateHeaders },
    );
  }
}

export async function write(
  request: Request,
  fn: (player: string) => Promise<unknown>,
  createPlayer = false,
) {
  const existing = getPlayer(request);
  const player = existing ?? (createPlayer ? randomUUID() : undefined);
  const response = await respond(async () => {
    if (crossOrigin(request))
      throw new AppError("Only same-origin requests are allowed.", 403);
    limitRequest(request, "write", player);
    if (!player) throw new AppError("This round expired. Start it again.", 410);
    return fn(player);
  });
  if (response.ok && !existing && player) setPlayer(response, player);
  return response;
}
