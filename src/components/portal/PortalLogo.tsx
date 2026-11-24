import officialLogo from "@/assets/site/site-logo.png.asset.json";
import { useSiteContent } from "@/components/cms/CmsProvider";
import { mediaUrl } from "@/lib/media-url";
import { cn } from "@/lib/utils";

export function PortalLogo({ className }: { className?: string }) {
  const { logoUrl } = useSiteContent();
  return <img src={mediaUrl(logoUrl || officialLogo.url)} alt="Paikarighor" className={cn("size-24 shrink-0 object-contain", className)} />;
}