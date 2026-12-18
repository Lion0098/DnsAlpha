import { API } from "./contract";
import { ApiError, bootstrapForToken, heartbeatForToken, loginAppUser, logoutToken, registerAppUser, selectDnsForToken } from "./logic.server";

const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(data), { status, headers });
}

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)/i.exec(header.trim());
  return match?.[1] ?? "";
}

function routeOf(request: Request): string {
  const url = new URL(request.url);
  const marker = "/api/v1/";
  const index = url.pathname.indexOf(marker);
  const rest = index === -1 ? "" : url.pathname.slice(index + marker.length);
  return rest.replace(/\/$/, "");
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  let data: unknown;
  try {
    data = await request.json();
  } catch {
    throw new ApiError(400, "JSON نامعتبر است.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new ApiError(400, "بدنهٔ درخواست باید یک شیء JSON باشد.");
  }
  return data as Record<string, unknown>;
}

export async function handleApi(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return json(null, 204);
  try {
    const route = routeOf(request);
    if (request.method === "GET" && (route === "health" || route === "")) {
      return json({ ok: true, service: "dnsalpha" });
    }
    if (request.method === "POST" && route === "register") {
      return json(await registerAppUser(await readJson(request)));
    }
    if (request.method === "POST" && route === "login") {
      return json(await loginAppUser(await readJson(request)));
    }
    if (request.method === "POST" && route === "logout") {
      return json(await logoutToken(bearer(request)));
    }
    if (request.method === "GET" && route === "bootstrap") {
      return json(await bootstrapForToken(bearer(request)));
    }
    if (request.method === "POST" && route === "select") {
      const body = await readJson(request);
      const dnsId = typeof body.dns_id === "string" ? body.dns_id.trim() : "";
      if (!dnsId) throw new ApiError(400, "dns_id لازم است.");
      return json(await selectDnsForToken(bearer(request), dnsId));
    }
    if (request.method === "POST" && route === "heartbeat") {
      return json(await heartbeatForToken(bearer(request), await readJson(request)));
    }
    return json({ ok: false, error: "این مسیر API وجود ندارد.", paths: API }, 404);
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    console.error(error);
    return json({ ok: false, error: "خطای داخلی سرور." }, 500);
  }
}
