import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { InlineText } from "@/components/cms/InlineEdit";
import { ImageControls, ImagePlaceholder } from "@/components/cms/ImageControls";
import { useSiteContent } from "@/components/cms/CmsProvider";
import { mediaUrl } from "@/lib/media-url";
import { isImageAddress } from "@/lib/images";
import type { PageNode } from "@/lib/site";
import type { Loc } from "./PageContent";
import { Blocks } from "./RichText";

export function ProductPictureGallery({ nodes, locOf }: { nodes: PageNode[]; locOf: (n: PageNode) => Loc | undefined }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All");
  const { imageUrl } = useSiteContent();
  const cells = nodes.flatMap((n) => n.kind === "row" ? n.columns.map((blocks, i) => ({ blocks, loc: locOf(n), column: i })) : []);
  const filtered = cells.filter(({ blocks }) => {
    const image = blocks.find((b) => b.type === "image");
    const text = blocks.map((b) => b.type === "image" ? [b.imageName, b.category, b.imageType].join(" ") : b.type === "button" ? b.label : b.content.map((s) => s.t).join("")).join(" ");
    return text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && (type === "All" || (image?.type === "image" && (image.imageType ?? "Single Product") === type));
  });
  return <section className="space-y-6">
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-48 flex-1"><Search className="absolute start-3 top-2.5 size-4 text-muted-foreground" /><Input className="ps-9" aria-label="Search product pictures" placeholder="Search pictures, products or categories…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <div className="flex gap-1" aria-label="Image type">{["All", "Single Product", "Combo"].map((v) => <Button key={v} size="sm" variant={type === v ? "secondary" : "ghost"} aria-pressed={type === v} onClick={() => setType(v)}>{v}</Button>)}</div>
      <span className="text-sm text-muted-foreground">{filtered.length} pictures</span>
    </div>
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filtered.map(({ blocks, loc, column }) => {
        const at = blocks.findIndex((b) => b.type === "image");
        const image = blocks[at];
        if (!image || image.type !== "image") return null;
        const url = imageUrl(image.src);
        const path = loc ? [...loc.path, "columns", column, at] : undefined;
        return <figure key={path?.join(".") ?? `${column}:${image.src}`} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-card">
          <div className="group/img relative aspect-square bg-muted">
            {url ? <a href={mediaUrl(url)} target="_blank" rel="noopener noreferrer"><img src={mediaUrl(url)} loading="lazy" alt={image.imageName ?? blocks.map((b) => b.type === "p" ? b.content.map((s) => s.t).join("") : "").join(" ")} className="h-full w-full object-contain" /></a> : <ImagePlaceholder className="h-full" />}
            {path && (isImageAddress(image.src) || !image.src ? <ImageControls sitePath={[...path, "src"]} label={image.imageName ?? "Product picture"} /> : <ImageControls imageKey={image.src} label={image.src} />)}
          </div>
          <figcaption className="space-y-3 p-4">
            <Blocks blocks={blocks.filter((_, i) => i !== at)} addImages={false} />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-primary">{path && image.category !== undefined ? <InlineText path={[...path, "category"]} value={image.category} scope="image" label="Picture category" /> : "Original pictures"}</span>
              <span aria-hidden>·</span><span>{image.imageType ?? "Single Product"}</span>
            </div>
            {image.imageName && <p className="break-all text-xs text-muted-foreground">{path ? <InlineText path={[...path, "imageName"]} value={image.imageName} scope="image" label="Image name" /> : image.imageName}</p>}
          </figcaption>
        </figure>;
      })}
    </div>
    {filtered.length === 0 && <p className="py-8 text-center text-muted-foreground">No matching pictures.</p>}
  </section>;
}