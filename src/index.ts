import Anthropic from "@anthropic-ai/sdk";

// ACCESS_CODE y ANTHROPIC_API_KEY son secretos: se guardan con «wrangler secret put», nunca en el código.
type Entorno = Env & { ANTHROPIC_API_KEY?: string; ACCESS_CODE?: string; ANTHROPIC_BASE_URL?: string };
type Imagen = { type: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; data: string };

const MAX_CUERPO = 9_000_000;
const MAX_TEXTO = 260_000;
const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const json = (cuerpo: unknown, status = 200) =>
  Response.json(cuerpo, { status, headers: { "cache-control": "no-store" } });
const error = (code: string, status: number) => json({ error: code }, status);

// Sin clave, o con un código corto, la conexión con Claude queda cerrada.
const listo = (env: Entorno) => !!env.ANTHROPIC_API_KEY && (env.ACCESS_CODE?.length ?? 0) >= 16;

async function mismoCodigo(a: string, b: string) {
  const h = (t: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return crypto.subtle.timingSafeEqual(x, y);
}

async function leerCuerpo(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_CUERPO) return null;
  if (!request.body) return "";
  const partes: Uint8Array[] = [];
  let total = 0;
  for await (const p of request.body as ReadableStream<Uint8Array>) {
    total += p.byteLength;
    if (total > MAX_CUERPO) return null;
    partes.push(p);
  }
  return new Blob(partes).text();
}

function validar(texto: string): { prompt: string; images: Imagen[] } | null {
  let v: unknown;
  try { v = JSON.parse(texto); } catch { return null; }
  if (!v || typeof v !== "object") return null;
  const { prompt, images = [] } = v as { prompt?: unknown; images?: unknown };
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_TEXTO) return null;
  if (!Array.isArray(images) || images.length > 4) return null;
  if (!images.every((i) => i && TIPOS.includes(i.type) && typeof i.data === "string")) return null;
  return { prompt, images: images as Imagen[] };
}

function codigoDe(e: unknown): string {
  if (e instanceof Anthropic.RateLimitError) return "rate_limited";
  if (e instanceof Anthropic.AuthenticationError) return "clave_invalida";
  if (e instanceof Anthropic.APIConnectionError) return "sin_conexion";
  if (e instanceof Anthropic.APIError) return "api_" + (e.status ?? "error");
  return "interno";
}

async function claude(request: Request, env: Entorno): Promise<Response> {
  if (request.method !== "POST") return error("metodo", 405);
  if (!listo(env)) return error("sin_configurar", 503);

  // El límite se cuenta antes de mirar el código, para frenar los intentos de adivinarlo.
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  if (!(await env.POR_IP.limit({ key: ip })).success) return error("rate_limited", 429);
  if (!(await mismoCodigo(request.headers.get("x-codigo") ?? "", env.ACCESS_CODE!))) return error("codigo", 401);
  if (!(await env.TOTAL.limit({ key: "claude" })).success) return error("rate_limited", 429);

  const cuerpo = await leerCuerpo(request);
  if (cuerpo === null) return error("muy_grande", 413);
  const datos = validar(cuerpo);
  if (!datos) return error("datos", 400);

  const cliente = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    baseURL: env.ANTHROPIC_BASE_URL || undefined,
    maxRetries: 1,
  });
  const flujo = cliente.beta.messages.stream({
    model: env.MODEL,
    max_tokens: 8000,
    // En una llamada importa más la rapidez que la profundidad.
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{
      role: "user",
      content: [
        ...datos.images.map((i) => ({
          type: "image" as const,
          source: { type: "base64" as const, media_type: i.type, data: i.data },
        })),
        { type: "text" as const, text: datos.prompt },
      ],
    }],
  });

  // Una línea JSON por evento: {"t": texto}, {"reinicio": true}, {"fin": true} o {"error": código}.
  const enc = new TextEncoder();
  const salida = new ReadableStream<Uint8Array>({
    async start(c) {
      const manda = (o: unknown) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        for await (const e of flujo) {
          if (e.type === "content_block_start" && e.content_block.type === "fallback") manda({ reinicio: true });
          if (e.type === "content_block_delta" && e.delta.type === "text_delta") manda({ t: e.delta.text });
        }
        const fin = await flujo.finalMessage();
        manda(fin.stop_reason === "refusal" ? { error: "rechazado" }
          : fin.stop_reason === "max_tokens" ? { error: "cortado" } : { fin: true });
      } catch (e) {
        if (flujo.aborted) return;
        const code = codigoDe(e);
        // Solo el tipo de fallo: nunca se registra lo que se dijo en la llamada.
        console.error(JSON.stringify({ evento: "claude_error", code }));
        manda({ error: code });
      }
      c.close();
    },
    cancel() { flujo.abort(); },
  });
  return new Response(salida, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/estado") return json({ listo: listo(env) });
    if (pathname === "/api/claude") return claude(request, env);
    if (pathname.startsWith("/api/")) return error("no_existe", 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Entorno>;
