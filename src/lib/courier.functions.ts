import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { applyHianList, isTooVague, matchAddress, pathaoDefault, type CourierResult } from "./courier";
import { lookupWithAi } from "./courier-ai.server";
import { loadDeliveryConfig } from "./delivery-config.server";
import { deliveryForResult, placeText, type DeliveryResult } from "./delivery";

/**
 * Single-address check: known areas answer instantly, others go to the AI/map lookup.
 * Courier (HIAN Select list) and delivery charge (official area lists) are decided separately
 * from the same central delivery config.
 */
export const checkCourierAddress = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ address: z.string().trim().min(1).max(1200) }).parse(data))
  .handler(async ({ data }): Promise<DeliveryResult> => {
    const cfg = await loadDeliveryConfig();
    let r: CourierResult;
    if (isTooVague(data.address)) r = { ...pathaoDefault(data.address), sources: [], via: "none" };
    else {
      const local = matchAddress(data.address);
      r = local ? { ...local, sources: [], via: "rules" } : await lookupWithAi(data.address);
    }
    r = applyHianList(r, placeText(data.address, r), cfg.hianThanas);
    const delivery = deliveryForResult(data.address, r, cfg);
    return { ...r, delivery };
  });
