import { BadgePercent, BookOpenCheck, CircleHelp, Images, Leaf, Link2, ScrollText, type LucideIcon } from "lucide-react";
import type { PageKind } from "@/lib/site";

export const KIND_ICON: Record<PageKind, LucideIcon> = {
  product: Leaf,
  faq: CircleHelp,
  sop: ScrollText,
  guideline: BookOpenCheck,
  offer: BadgePercent,
  resource: Link2,
  gallery: Images,
};
