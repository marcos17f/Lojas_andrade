import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const DESTINO = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

async function encaminhar(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  if (!DESTINO) {
    return Response.json({ status: 503, detail: "API não configurada." }, { status: 503 });
  }
  const { path } = await ctx.params;
  if (!path.length || path.some((s) => s === ".." || s.includes("/") || s.includes("\\"))) {
    return Response.json({ status: 400, detail: "Caminho inválido." }, { status: 400 });
  }

  const url = `${DESTINO}/api/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const cabecalhos = new Headers();
  for (const nome of ["content-type", "accept", "cookie", "authorization", "user-agent"]) {
    const v = req.headers.get(nome);
    if (v) cabecalhos.set(nome, v);
  }
  const xff = req.headers.get("x-forwarded-for");
  if (xff) cabecalhos.set("x-forwarded-for", xff);
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  cabecalhos.set("x-forwarded-proto", proto);

  const temCorpo = req.method !== "GET" && req.method !== "HEAD";
  let res: Response;
  try {
    res = await fetch(url, {
      method: req.method,
      headers: cabecalhos,
      body: temCorpo ? await req.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: req.signal,
    });
  } catch {
    return Response.json({ status: 502, detail: "Servidor indisponível no momento. Tente de novo em instantes." }, { status: 502 });
  }

  const saida = new Headers();
  for (const nome of ["content-type", "cache-control", "retry-after"]) {
    const v = res.headers.get(nome);
    if (v) saida.set(nome, v);
  }
  if (saida.get("content-type")?.includes("text/event-stream")) {
    saida.set("x-accel-buffering", "no");
  }
  const ehHttpLocal = proto === "http";
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  for (const c of cookies) {
    saida.append("set-cookie", ehHttpLocal ? c.replace(/;\s*Secure\b/gi, "") : c);
  }

  const semCorpo = res.status === 204 || res.status === 205 || res.status === 304;
  return new Response(semCorpo ? null : res.body, { status: res.status, headers: saida });
}

export const GET = encaminhar;
export const POST = encaminhar;
export const PUT = encaminhar;
export const PATCH = encaminhar;
export const DELETE = encaminhar;
