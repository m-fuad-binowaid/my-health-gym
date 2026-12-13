interface KVNamespaceBinding {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  SITE_CONFIG_KV?: KVNamespaceBinding;
  ADMIN_PIN?: string;
  ADMIN_PASSWORD?: string;
}

interface EventContext<E> {
  request: Request;
  env: E;
}

const KV_KEY = "site-config:v2";
const DEFAULT_ADMIN_PIN = "1234";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function getExpectedPin(env: Env): string {
  const configured = (env.ADMIN_PASSWORD || env.ADMIN_PIN)?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ADMIN_PIN;
}

export async function onRequestGet(
  context: EventContext<Env>,
): Promise<Response> {
  const kv = context.env?.SITE_CONFIG_KV;
  if (!kv) {
    return jsonResponse({
      ok: true,
      configured: false,
      config: null,
    });
  }

  try {
    const raw = await kv.get(KV_KEY);
    if (!raw) {
      return jsonResponse({
        ok: true,
        configured: true,
        config: null,
      });
    }

    return jsonResponse({
      ok: true,
      configured: true,
      config: JSON.parse(raw),
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        configured: true,
        error: err instanceof Error ? err.message : "KV_READ_FAILED",
      },
      500,
    );
  }
}

export async function onRequestPost(
  context: EventContext<Env>,
): Promise<Response> {
  try {
    const body = (await context.request.json()) as { pin?: string } | null;
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

    if (!pin || pin !== getExpectedPin(context.env)) {
      return jsonResponse({ ok: false, error: "INVALID_PIN" }, 401);
    }

    return jsonResponse({
      ok: true,
      configured: Boolean(context.env?.SITE_CONFIG_KV),
    });
  } catch {
    return jsonResponse({ ok: false, error: "BAD_REQUEST" }, 400);
  }
}

export async function onRequestPut(
  context: EventContext<Env>,
): Promise<Response> {
  const providedPin = context.request.headers.get("x-admin-pin")?.trim() ?? "";
  if (!providedPin || providedPin !== getExpectedPin(context.env)) {
    return jsonResponse({ ok: false, error: "UNAUTHORIZED" }, 401);
  }

  const kv = context.env?.SITE_CONFIG_KV;
  if (!kv) {
    return jsonResponse({ ok: false, error: "KV_NOT_BOUND" }, 503);
  }

  try {
    const body = (await context.request.json()) as {
      config?: Record<string, unknown>;
    } | null;
    const config = body?.config;

    if (
      !config ||
      typeof config !== "object" ||
      !Array.isArray(config.branches) ||
      !config.campaigns ||
      typeof config.campaigns !== "object"
    ) {
      return jsonResponse({ ok: false, error: "INVALID_CONFIG" }, 400);
    }

    await kv.put(KV_KEY, JSON.stringify(config));
    return jsonResponse({ ok: true, saved: true });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : "KV_WRITE_FAILED",
      },
      500,
    );
  }
}
