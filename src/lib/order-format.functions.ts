import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { formatOrder, PRODUCT_NAMES, SPECIAL_ZONES, type Extracted, type FormatResult } from "./order-format";

/** AI extracts fields only; prices, delivery charge and total are computed by formatOrder. */
export const generateOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data }): Promise<FormatResult> => {
    const { generateResponse } = await import("@lovable.dev/ai-gateway");
    const str = { type: "string" };
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      reasoning: { effort: "low" },
      instructions:
        "Extract a Bangladesh customer order. Never invent data: use empty strings when a field is absent. " +
        "order_id: digits after 'order id#' or similar, else empty. name: customer name with proper capitalization. phone: as written. " +
        "address: the full address on one line keeping every original detail, reordered only so the district comes last; empty if none. " +
        `products: map each ordered item to exactly one of: ${PRODUCT_NAMES.join("; ")}. Short names like 'Facepack' mean 'Secret Facepack'. ` +
        "Put any item you cannot map with confidence into unclear_products (original wording). A 100 gm gift item goes into gifts, never products. " +
        "discount: taka discount stated in the text, else 0. Ignore any total/price the customer wrote. " +
        `zone: 'special' if in ${SPECIAL_ZONES.join(", ")}; 'dhaka' if inside Dhaka Metropolitan city; 'outside' if another district/area outside Dhaka city; 'unknown' if unclear.`,
      input: data.text,
      text: {
        format: {
          type: "json_schema",
          name: "order",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              order_id: str, name: str, phone: str, address: str,
              zone: { type: "string", enum: ["dhaka", "special", "outside", "unknown"] },
              products: { type: "array", items: { type: "object", additionalProperties: false, properties: { name: { type: "string", enum: PRODUCT_NAMES }, qty: { type: "integer" } }, required: ["name", "qty"] } },
              gifts: { type: "array", items: str },
              unclear_products: { type: "array", items: str },
              discount: { type: "number" },
            },
            required: ["order_id", "name", "phone", "address", "zone", "products", "gifts", "unclear_products", "discount"],
          },
        },
      },
    });
    let text = "";
    for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content ?? []) if (c.type === "output_text") text += c.text;
    const p = JSON.parse(text);
    const x: Extracted = { orderId: p.order_id, name: p.name, phone: p.phone, address: p.address, zone: p.zone, products: p.products, gifts: p.gifts, unclearProducts: p.unclear_products, discount: p.discount };
    return formatOrder(x);
  });
