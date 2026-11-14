import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { isTooVague, matchAddress, type CourierResult } from "./courier";
import { lookupWithAi, VERIFY_MESSAGE } from "./courier-ai.server";

/** Single-address check: known areas answer instantly, others go to the AI lookup. */
export const checkCourierAddress = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ address: z.string().trim().min(1).max(1200) }).parse(data))
  .handler(async ({ data }): Promise<CourierResult> => {
    if (isTooVague(data.address))
      return { area: data.address.trim(), thana: null, courier: null, reason: VERIFY_MESSAGE, sources: [] };
    const local = matchAddress(data.address);
    if (local) return { ...local, sources: [] };
    return lookupWithAi(data.address);
  });
