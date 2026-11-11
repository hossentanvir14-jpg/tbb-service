import { GatewayError, generateResponse } from "@lovable.dev/ai-gateway";

import { findHianThana, HIAN_THANAS, type CourierResult, type CourierSource } from "./courier";

const NOT_FOUND = "এলাকাটি নিশ্চিতভাবে পাওয়া যায়নি। পূর্ণ ঠিকানা ও থানার নাম দিন।";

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
        "area_bn: the locality name in Bangla. thana_bn: the police station in Bangla, or empty if unknown. found: false if you cannot locate the place.",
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
            },
            required: ["found", "area_bn", "thana_bn", "hian_thana"],
          },
        },
      },
    });
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("courier AI lookup failed", e.code, e.ids);
      throw new Error("AI থেকে ফলাফল পাওয়া যায়নি। একটু পরে আবার চেষ্টা করুন।");
    }
    throw e;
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

  let parsed: { found: boolean; area_bn: string; thana_bn: string; hian_thana: string };
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("AI থেকে ফলাফল পাওয়া যায়নি।");
  }

  const hian = findHianThana(parsed.hian_thana);
  const area = parsed.area_bn.trim() || address;
  if (hian)
    return {
      area,
      thana: hian.bn,
      courier: "Hian Courier",
      reason: `${area} এলাকাটি ${hian.bn} থানার আওতাভুক্ত, যা হিয়ান কুরিয়ার সেবা দেয়।`,
      sources: sources.slice(0, 5),
    };
  const thana = parsed.thana_bn.trim() || null;
  return {
    area,
    thana,
    courier: "Pathao",
    reason: parsed.found
      ? `${thana ?? area} নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।`
      : `${NOT_FOUND} নির্ধারিত ১৯টি থানার কোনোটিতে মেলেনি, তাই Pathao।`,
    sources: sources.slice(0, 5),
  };
}
