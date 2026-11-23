import { BadgePercent, BookOpenCheck, CircleHelp, Gift, Heart, Images, Leaf, Link2, MessageCircle, Phone, ScrollText, ShieldCheck, Sparkles, Star, Truck, type LucideIcon } from "lucide-react";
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

/** Icons an admin can choose for a page (Manage Pages → Page Icon). */
export const PAGE_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  help: { icon: CircleHelp, label: "Question" }, leaf: { icon: Leaf, label: "Leaf" }, scroll: { icon: ScrollText, label: "Script" },
  book: { icon: BookOpenCheck, label: "Guide" }, badge: { icon: BadgePercent, label: "Offer" }, link: { icon: Link2, label: "Link" },
  images: { icon: Images, label: "Pictures" }, sparkles: { icon: Sparkles, label: "Sparkle" }, heart: { icon: Heart, label: "Heart" },
  star: { icon: Star, label: "Star" }, shield: { icon: ShieldCheck, label: "Shield" }, phone: { icon: Phone, label: "Phone" },
  truck: { icon: Truck, label: "Delivery" }, gift: { icon: Gift, label: "Gift" }, message: { icon: MessageCircle, label: "Message" },
};
export function pageIcon(p: { kind: PageKind; icon?: string | undefined }): LucideIcon {
  return (p.icon && PAGE_ICONS[p.icon]?.icon) || KIND_ICON[p.kind];
}
