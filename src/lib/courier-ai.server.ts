import { GatewayError, generateResponse } from "@lovable.dev/ai-gateway";

import { findHianThana, HIAN_THANAS, matchAddress, pathaoDefault, type CourierResult, type CourierSource } from "./courier";

/** No place found anywhere: the address names no HIAN Select thana, so it is Pathao. */
const unplaced = (address: string): CourierResult => ({ ...pathaoDefault(address), sources: [], via: "none" });

const PATHAO_FOUND = (area: string) => `${area} নির্ধারিত ১৯টি থানার বাইরে, তাই Pathao Courier।`;

/**
 * Map lookup (OpenStreetMap geocoder, Bangladesh only). The found place's full
 * address is run through the same 19-thana rules; a found place that matches
 * none of them is Pathao. Returns null only when no place is found at all.
 */
export async function lookupWithMap(address: string): Promise<CourierResult | null> {
  // Try the full address, then drop leading parts (house/road) until a place is found.
  const pieces = address.split(/[,،।]/).map((x) => x.trim()).filter(Boolean);
  for (let i = 0; i < Math.min(pieces.length, 3); i++) {
    const r = await geocode(address, pieces.slice(i).join(", "));
    if (r !== undefined) return r;
  }
  return null;
}

async function geocode(address: string, query: string): Promise<CourierResult | null | undefined> {
  let places: { display_name: string; name?: string; lat: string; lon: string }[];
  try {
    const url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=bd&accept-language=en&q=" +
      encodeURIComponent(query);
    const r = await fetch(url, { headers: { "User-Agent": "PKG-Service-Portal/1.0 (delivery partner check)" } });
    if (!r.ok) {
      console.error("courier map lookup failed", r.status, await r.text());
      return null;
    }
    places = await r.json();
  } catch (e) {
    console.error("courier map lookup failed", e);
    return null;
  }
  const p = places[0];
  if (!p) return undefined;
  const parts = p.display_name.split(",").map((x) => x.trim()).filter((x) => x && !/^\d+$/.test(x));
  const area = parts.filter((x) => !/bangladesh|division/i.test(x)).slice(0, 3).join(", ") || p.name || address;
  const sources: CourierSource[] = [
    { title: `OpenStreetMap: ${p.display_name}`, url: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}` },
  ];
  const m = matchAddress(`${address}, ${p.display_name}`);
  const geo = p.display_name;
  if (m) return { ...m, area: m.courier === "Hian Courier" ? m.area : area, sources, via: "map", geo };
  return { area, thana: null, courier: "Pathao", reason: PATHAO_FOUND(area), sources, via: "map", geo };
}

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
        "area_bn: the locality name in Bangla. area_en: the locality name in English. thana_bn: the police station in Bangla, or empty if unknown. " +
        "district_en: the district in English (e.g. Dhaka, Gazipur, Narayanganj, Chattogram), or empty if unknown. found: false if you cannot locate the place. " +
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
              area_en: { type: "string" },
              thana_bn: { type: "string" },
              district_en: { type: "string" },
              hian_thana: { type: "string" },
              outside_certain: { type: "boolean" },
            },
            required: ["found", "area_bn", "area_en", "thana_bn", "district_en", "hian_thana", "outside_certain"],
          },
        },
      },
    });
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("courier location lookup failed", e.code, e.ids);
    } else console.error("courier location lookup failed", e);
    return (await lookupWithMap(address)) ?? unplaced(address);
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

  let parsed: { found: boolean; area_bn: string; area_en?: string; thana_bn: string; district_en?: string; hian_thana: string; outside_certain: boolean };
  try {
    parsed = JSON.parse(text);
  } catch {
    return (await lookupWithMap(address)) ?? unplaced(address);
  }

  // The AI only names the place; the courier is decided by the 19-thana list.
  const hian = parsed.found ? findHianThana(parsed.hian_thana) : undefined;
  const area = parsed.area_bn.trim() || address;
  const top = sources.slice(0, 5);
  const geo = [parsed.area_en ?? "", parsed.district_en ?? ""].filter(Boolean).join(", ");
  if (hian)
    return {
      area,
      thana: hian.bn,
      courier: "Hian Courier",
      reason: `${area} এলাকাটি ${hian.bn} থানার আওতাভুক্ত, যা HIAN Select সেবা দেয়।`,
      sources: top,
      via: "ai",
      geo,
    };
  const thana = parsed.thana_bn.trim() || null;
  if (!parsed.found) return (await lookupWithMap(address)) ?? unplaced(address);
  return {
    area,
    thana,
    courier: "Pathao",
    reason: PATHAO_FOUND(thana ?? area),
    sources: top,
    via: "ai",
    geo,
  };
}
