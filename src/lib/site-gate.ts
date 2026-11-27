/**
 * Whole-website network gate helpers (pure, runtime-neutral: Web Crypto only).
 * The Owner pass cookie proves, without trusting anything the browser claims, that the
 * Owner's password was checked by the server: value = `<userId>.<expiresAtSeconds>.<hmac>`.
 */
export const OWNER_PASS_COOKIE = "pkg_owner_pass";
export const OWNER_PASS_PATH = "/owner-access";
export const OWNER_PASS_HOURS = 12;
/** Failed Owner-pass attempts allowed per network in 15 minutes. */
export const OWNER_PASS_MAX_FAILURES = 5;

const enc = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  let s = "";
  for (const b of sig) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function signOwnerPass(secret: string, userId: string, nowMs: number, hours = OWNER_PASS_HOURS) {
  const exp = Math.floor(nowMs / 1000) + hours * 3600;
  const body = `${userId}.${exp}`;
  return `${body}.${await hmac(secret, body)}`;
}

/** Valid only when the signature matches, it has not expired, and it belongs to the current Owner. */
export async function verifyOwnerPass(secret: string, value: string | null | undefined, ownerId: string | null | undefined, nowMs: number) {
  if (!secret || !value || !ownerId) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [uid, exp, sig] = parts as [string, string, string];
  if (uid !== ownerId || !/^\d+$/.test(exp) || Number(exp) * 1000 <= nowMs) return false;
  return safeEqual(sig, await hmac(secret, `${uid}.${exp}`));
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title><style>body{font-family:system-ui,sans-serif;max-width:26rem;margin:15vh auto;padding:0 1.25rem;color:#1f2937}h1{font-size:1.25rem}input,button{display:block;width:100%;box-sizing:border-box;margin:.5rem 0;padding:.6rem;font:inherit}button{cursor:pointer}p.e{color:#b91c1c}</style></head><body>${body}</body></html>`;

/** Plain 403 body: no application, scripts, styles or portal content. */
export function forbiddenHtml() {
  return page("403 Forbidden", "<h1>403 Forbidden</h1><p>Access from this network is not allowed.</p>");
}

export function ownerPassHtml(error?: string) {
  const err = error ? `<p class="e">${error.replace(/[<>&"]/g, "")}</p>` : "";
  return page("Owner access", `<h1>Owner access</h1>${err}<form method="post" action="${OWNER_PASS_PATH}"><input name="email" type="email" placeholder="Owner email" autocomplete="username" required><input name="password" type="password" placeholder="Password" autocomplete="current-password" required><button type="submit">Continue</button></form>`);
}
