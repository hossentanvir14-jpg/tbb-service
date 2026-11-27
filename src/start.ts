import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Whole-website network gate: when the IP restriction is ON, every page, server function and
// server route answers 403 to unapproved networks before any app code runs (Owner pass excepted).
// Skipped on the local dev server, which has no trusted visitor address.
const siteGateMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (import.meta.env.DEV) return next();
  let blocked: Response | null;
  try {
    const { siteGate } = await import("./lib/site-gate.server");
    blocked = await siteGate(request);
  } catch (error) {
    console.error(error);
    const { forbiddenHtml } = await import("./lib/site-gate");
    blocked = new Response(forbiddenHtml(), { status: 403, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store, private" } });
  }
  return blocked ?? next();
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [siteGateMiddleware, errorMiddleware, csrfMiddleware],
}));
