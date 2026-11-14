import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { isTooVague, matchAddress, pathaoDefault, type CourierResult } from "./courier";
import { lookupWithAi } from "./courier-ai.server";

/** Single-address check: known areas answer instantly, others go to the AI/map lookup; always HIAN or Pathao. */
export const checkCourierAddress = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ address: z.string().trim().min(1).max(1200) }).parse(data))
  .handler(async ({ data }): Promise<CourierResult> => {
    if (isTooVague(data.address))
      return { ...pathaoDefault(data.address), sources: [] };
    const local = matchAddress(data.address);
    if (local) return { ...local, sources: [] };
    return lookupWithAi(data.address);
  });
