import { GatewayError, generateResponse } from "@lovable.dev/ai-gateway";

import { findHianThana, HIAN_THANAS, type CourierResult, type CourierSource } from "./courier";

export const VERIFY_MESSAGE = "ঠিকানাটি স্পষ্টভাবে শনাক্ত করা যায়নি। অনুগ্রহ করে সম্পূর্ণ ঠিকানা ও থানার নাম লিখুন।";

/** Lookup failures never surface as an error; the address is flagged for verification instead. */
const unplaced = (address: string): CourierResult => ({
  area: address.trim(),
  thana: null,
  courier: null,
  reason: VERIFY_MESSAGE,
  sources: [],
});

/** Asks the AI (with web search) which police station an unknown address belongs to. */
export async function lookupWithAi(address: string): Promise<CourierResult> {
  const thanaList = HIAN_THANAS.map((z) => `${z.en} (${z.bn})`).join("; ");
  let res;
  try {
    res = await generateResponse({
      model: "openai/gpt-6-astra",
      reasoning: { effort: "low" },
      tools: [{ type: "web_search" }],
      instructions:
        "You identify the police station (থানা) of a Bangladesh delivery address. Search the web when unsure. " +
        `Hian Courier covers only these 19 police stations: ${thanaList}. ` +
        "Set hian_thana to the exact English name from that list when the address is inside one of them, otherwise an empty string. " +
        "area_bn: the locality name in Bangla. thana_bn: the police station in Bangla, or empty if unknown. found: false if you cannot locate the place. " +
        "outside_certain: true only when you are sure the address is NOT inside any of those 19 police stations " +
        "(for example it is in another district); false when the address is too vague to tell (e.g. only 'Dhaka' or only 'Gazipur').",
      input: `Address: ${address}`,
      text: {
        format: {
          type: "json_schema",
          name: "courier_zone",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              found: { type: "boolean" },
              area_bn: { type: "string" },
              thana_bn: { type: "string" },
              hian_thana: { type: "string" },
              outside_certain: { type: "boolean" },
            },
            required: ["found", "area_bn", "thana_bn", "hian_thana", "outside_certain"],
          },
        },
      },
    });
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("courier location lookup failed", e.code, e.ids);
    } else console.error("courier location lookup failed", e);
    return unplaced(address);
  }

  let text = "";
  const sources: CourierSource[] = [];
  for (const item of res.output ?? []) {
    if (item.type !== "message") continue;
    for (const c of item.content ?? []) {
      if (c.type !== "output_text") continue;
      text += c.text;
      for (const a of c.annotations ?? [])
        if (a.type === "url_citation" && !sources.some((s) => s.url === a.url))
          sources.push({ title: a.title || a.url, url: a.url });
    }
  }

  let parsed: { found: boolean; area_bn: string; thana_bn: string; hian_thana: string; outside_certain: boolean };
  try {
    parsed = JSON.parse(text);
  } catch {
    return unplaced(address);
  }

  // The AI only names the place; the courier is decided by the 19-thana list.
  const hian = parsed.found ? findHianThana(parsed.hian_thana) : undefined;
  const area = parsed.area_bn.trim() || address;
  const top = sources.slice(0, 5);
  if (hian)
    return {
      area,
      thana: hian.bn,
      courier: "Hian Courier",
      reason: `${area} এলাকাটি ${hian.bn} থানার আওতাভুক্ত, যা হিয়ান কুরিয়ার সেবা দেয়।`,
      sources: top,
    };
  const thana = parsed.thana_bn.trim() || null;
  if (!parsed.found || !parsed.outside_certain)
    return { area: parsed.found ? area : address, thana, courier: null, reason: VERIFY_MESSAGE, sources: top };
  return {
    area,
    thana,
    courier: "Pathao",
    reason: `${thana ?? area} নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।`,
    sources: top,
  };
}
