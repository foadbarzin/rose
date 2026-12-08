const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "same-origin"
    }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, authorization"
        }
      });
    }

    if (url.pathname === "/api/health") {
      let database = "not_configured";
      if (env.DB) {
        try {
          await env.DB.prepare("SELECT 1 AS ok").first();
          database = "connected";
        } catch {
          database = "error";
        }
      }

      return json({
        ok: true,
        application: "Rose Finance",
        version: "0.1.0",
        currency: "IRR",
        calendar: "jalali-display",
        database
      });
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "not_implemented", message: "این بخش هنوز پیاده‌سازی نشده است." }, 501);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Rose Finance - assets are not configured", { status: 503 });
  }
};
