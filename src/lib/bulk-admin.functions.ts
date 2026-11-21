import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  callerIp,
  clearFailures,
  isConfigured,
  issueToken,
  lockedFor,
  passwordMatches,
  recordFailure,
  verifyToken,
} from "./bulk-admin.server";
import { checkDeliveryRows, type DeliveryRow } from "./delivery";
import { loadDeliveryConfig } from "./delivery-config.server";

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; reason: "wrong"; attemptsLeft: number }
  | { ok: false; reason: "locked"; retryAfterSec: number }
  | { ok: false; reason: "not_configured" };

export const bulkAdminLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().max(200) }).parse(d))
  .handler(async ({ data }): Promise<LoginResult> => {
    if (!isConfigured()) return { ok: false, reason: "not_configured" };
    const ip = callerIp();
    const wait = lockedFor(ip);
    if (wait > 0) return { ok: false, reason: "locked", retryAfterSec: wait };
    if (!(await passwordMatches(data.password))) {
      await new Promise((r) => setTimeout(r, 400));
      const attemptsLeft = recordFailure(ip);
      if (attemptsLeft === 0) return { ok: false, reason: "locked", retryAfterSec: lockedFor(ip) };
      return { ok: false, reason: "wrong", attemptsLeft };
    }
    clearFailures(ip);
    return { ok: true, ...(await issueToken()) };
  });

export const bulkAdminSession = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().max(1000) }).parse(d))
  .handler(async ({ data }) => ({ ok: await verifyToken(data.token) }));

const cell = z.union([z.string().max(5000), z.number(), z.boolean(), z.null()]);

/** Bulk order check — only runs for a valid admin token. */
export const bulkCheckRows = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ token: z.string().max(1000), rows: z.array(z.record(z.string().max(200), cell)).max(2000) })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: true; rows: DeliveryRow[] | null } | { ok: false; reason: "unauthorized" }> => {
    if (!(await verifyToken(data.token))) return { ok: false, reason: "unauthorized" };
    return { ok: true, rows: checkDeliveryRows(data.rows, await loadDeliveryConfig()) };
  });
