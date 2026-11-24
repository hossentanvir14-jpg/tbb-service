import { mediaUrl } from "@/lib/media-url";
import { menuOrder } from "@/lib/images";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Home, Menu, PackageCheck, PackageSearch, PanelLeftClose, PanelLeftOpen, Search, Stethoscope, Tags, Truck } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useDelivery, useSiteContent } from "@/components/cms/CmsProvider";
import { supabase } from "@/integrations/supabase/client";
import { readLocalPref, resolveSidebarCollapsed, sidebarStorageKey } from "@/lib/sidebar-pref";
import { pageIcon } from "./kind-icons";
import { SearchDialog } from "./SearchDialog";
import { ReferralAnnouncement, ReferralShortcut } from "@/components/referral/ReferralAnnouncement";

function Brand() {
  const { logoUrl, SITE_NAME } = useSiteContent();
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-sidebar-foreground shadow-card">
        {logoUrl && <img src={mediaUrl(logoUrl)} alt="পাইকারিঘর" className="size-9 object-contain" />}
      </span>
      <span className="leading-tight">
        <span className="block font-display text-lg font-semibold tracking-tight">{SITE_NAME}</span>
        <span className="block text-xs text-sidebar-muted">পাইকারিঘর</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate, signedIn }: { onNavigate?: () => void; signedIn?: boolean }) {
  const { home, pages } = useSiteContent();
  const delivery = useDelivery();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const item = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[0.92rem] leading-snug transition-colors";
  const idle = "text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  const on = "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-[inset_3px_0_0_var(--sidebar-highlight)]";
  return (
    <nav aria-label="Site" className="space-y-0.5">
      <Link to="/" onClick={onNavigate} className={cn(item, pathname === "/" ? on : idle)}>
        <Home className="size-4 shrink-0" />
        Home
      </Link>
      <div className="py-1.5"><ReferralShortcut variant="menu" onNavigate={onNavigate} /></div>
      <div className="ms-4 space-y-0.5 border-s border-sidebar-border ps-2 pt-1">
        {menuOrder(pages).map((p) => {
          const Icon = pageIcon(p);
          const active = pathname === `/${p.slug}`;
          const faceGroup = home.faqGroups.find((g) => g.links.some((l) => l.href === "/acne-pack-faq"));
          const startsFaceGroup = faceGroup?.links[0]?.href === `/${p.slug}`;
          return (
            <div key={p.slug}>
              {startsFaceGroup && (
                <div className="px-3 pb-1 pt-3 text-xs font-semibold text-sidebar-muted">{faceGroup.label}</div>
              )}
            <Link
              to="/$slug"
              params={{ slug: p.slug }}
              onClick={onNavigate}
              className={cn(item, active ? on : idle)}
            >
              <Icon className={cn("size-3.5 shrink-0", active ? "" : "text-sidebar-muted")} />
              <span>{p.title}</span>
            </Link>
            </div>
          );
        })}
        <div className="px-3 pb-1 pt-3 text-xs font-semibold text-sidebar-muted">Tools</div>
        <Link
          to="/acne-free-consultancy"
          onClick={onNavigate}
          className={cn(item, pathname === "/acne-free-consultancy" ? on : idle)}
        >
          <Stethoscope className={cn("size-3.5 shrink-0", pathname === "/acne-free-consultancy" ? "" : "text-sidebar-muted")} />
          <span>{home.acneConsultancy.label}</span>
        </Link>
        <Link
          to="/delivery-courier-check"
          onClick={onNavigate}
          className={cn(item, pathname === "/delivery-courier-check" ? on : idle)}
        >
          <Truck className={cn("size-3.5 shrink-0", pathname === "/delivery-courier-check" ? "" : "text-sidebar-muted")} />
          <span>{home.courierCheck.label}</span>
        </Link>
        <Link
          to="/delivery-charges"
          onClick={onNavigate}
          className={cn(item, pathname === "/delivery-charges" ? on : idle)}
        >
          <PackageCheck className={cn("size-3.5 shrink-0", pathname === "/delivery-charges" ? "" : "text-sidebar-muted")} />
          <span>{delivery.title}</span>
        </Link>
        <Link
          to="/push-sell-offer-campaign"
          onClick={onNavigate}
          className={cn(item, pathname === "/push-sell-offer-campaign" ? on : idle)}
        >
          <Tags className={cn("size-3.5 shrink-0", pathname === "/push-sell-offer-campaign" ? "" : "text-sidebar-muted")} />
          <span>{home.pushSellCampaign.label}</span>
        </Link>
        {signedIn && (
          <Link
            to="/nuport-order-tracker"
            onClick={onNavigate}
            className={cn(item, pathname === "/nuport-order-tracker" ? on : idle)}
          >
            <PackageSearch className={cn("size-3.5 shrink-0", pathname === "/nuport-order-tracker" ? "" : "text-sidebar-muted")} />
            <span>Nuport Order Tracker</span>
          </Link>
        )}
      </div>
    </nav>
  );
}

function SearchTrigger({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-3 py-2 text-sm text-sidebar-muted transition-colors hover:text-sidebar-foreground",
        className,
      )}
    >
      <Search className="size-4" />
      <span className="flex-1 text-left">Search</span>
      <kbd className="rounded border border-sidebar-border px-1.5 text-[10px]">Ctrl K</kbd>
    </button>
  );
}

/** Back button colours for the dark sidebar, rail and phone header. */
const ON_SIDEBAR = "[&_button]:border-sidebar-highlight/35 [&_button]:bg-sidebar-primary/25 [&_button]:text-sidebar-highlight [&_button:hover]:bg-sidebar-primary/45";

function BackButton({ className, compact }: { className?: string; compact?: boolean }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname === "/") return null;
  const goBack = () => {
    // TanStack stores an in-app history index; 0 means opened directly (bookmark, refresh, external link).
    const idx = (window.history.state as { __TSR_index?: number } | null)?.__TSR_index ?? 0;
    if (idx > 0) window.history.back();
    else void navigate({ to: "/" });
  };
  return (
    <div className={className}>
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/20 active:scale-95"
      >
        <ArrowLeft className="size-4" />
        <span className={compact ? "sr-only sm:not-sr-only" : ""}>Back</span>
      </button>
    </div>
  );
}

/** Saves the sidebar state on the signed-in user's own profile (the query only runs once awaited). */
function saveToAccount(uid: string, collapsed: boolean) {
  void supabase
    .from("profiles")
    .update({ sidebar_collapsed: collapsed })
    .eq("id", uid)
    .then(({ error }) => {
      if (error) console.warn("Could not save sidebar preference", error.message);
    });
}

export function AppShell({ children }: { children: ReactNode }) {
  const { settings } = useSiteContent();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Starts collapsed: that is the state for anyone with no saved preference yet.
  const [collapsed, setCollapsed] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  // undefined = not loaded yet, null = not signed in.
  const userRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    async function load(uid: string | null) {
      userRef.current = uid;
      const key = sidebarStorageKey(uid);
      let saved = readLocalPref(window.localStorage.getItem(key));
      if (saved !== null) setCollapsed(saved);
      if (uid) {
        const { data } = await supabase.from("profiles").select("sidebar_collapsed").eq("id", uid).maybeSingle();
        if (!active || userRef.current !== uid) return;
        if (data?.sidebar_collapsed != null) saved = data.sidebar_collapsed;
        else if (data) saveToAccount(uid, resolveSidebarCollapsed(saved));
      }
      const next = resolveSidebarCollapsed(saved);
      setCollapsed(next);
      window.localStorage.setItem(key, next ? "1" : "0");
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user.id ?? null;
      setSignedIn(!!uid);
      // Run outside the auth callback so the profile query can't block the auth client.
      if (uid !== userRef.current) setTimeout(() => void load(uid), 0);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      const uid = userRef.current ?? null;
      window.localStorage.setItem(sidebarStorageKey(uid), next ? "1" : "0");
      if (uid) saveToAccount(uid, next);
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Inside editable text, Ctrl+B / Ctrl+K belong to the editor (Bold), not the portal shortcuts.
      const t = e.target as HTMLElement | null;
      if (t?.isContentEditable || t?.closest?.("input, textarea, select")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={cn("min-h-screen transition-[padding] duration-300", collapsed ? "lg:ps-32" : "lg:ps-80")}>
      <aside
        aria-hidden={collapsed}
        inert={collapsed}
        className={cn(
          "fixed inset-y-0 start-0 z-30 hidden w-80 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-300 lg:flex",
          collapsed && "-translate-x-full",
        )}
      >
        <div className="space-y-4 border-b border-sidebar-border p-5">
          <div className="flex items-start justify-between gap-2">
            <Brand />
            <button
              type="button"
              aria-label="Hide menu"
              title="Hide menu (Ctrl B)"
              onClick={toggleSidebar}
              className="rounded-lg p-2 text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
            >
              <PanelLeftClose className="size-5" />
            </button>
          </div>
          <BackButton className={ON_SIDEBAR} />
          <SearchTrigger onClick={() => setSearchOpen(true)} />
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          <NavList signedIn={signedIn} />
        </div>
      </aside>

      {/* Desktop with the menu hidden: a slim pinned rail, Menu on top and Back directly below it. */}
      <div
        className={cn(
          "fixed inset-y-0 start-0 z-30 hidden w-32 flex-col gap-2 bg-sidebar p-3 shadow-card",
          collapsed ? "lg:flex" : "pointer-events-none",
        )}
        aria-hidden={!collapsed}
        inert={!collapsed}
      >
        <button
          type="button"
          aria-label="Show menu"
          title="Show menu (Ctrl B)"
          onClick={toggleSidebar}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
        >
          <PanelLeftOpen className="size-5" />
          Menu
        </button>
        <BackButton className={cn(ON_SIDEBAR, "[&_button]:w-full")} />
        <ReferralShortcut variant="rail" />
      </div>

      <header className="sticky top-0 z-20 bg-sidebar px-4 py-3 text-sidebar-foreground shadow-card lg:hidden">
       <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
          className="rounded-lg p-2 hover:bg-sidebar-accent"
        >
          <Menu className="size-5" />
        </button>
        <div className="flex-1">
          <Brand />
        </div>
        <ReferralShortcut variant="icon" />
        <button
          type="button"
          aria-label="Search"
          onClick={() => setSearchOpen(true)}
          className="rounded-lg p-2 hover:bg-sidebar-accent"
        >
          <Search className="size-5" />
        </button>
       </div>
        <BackButton className={cn(ON_SIDEBAR, "mt-2")} />
      </header>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[86vw] max-w-sm overflow-y-auto border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="mb-4 pe-8">
            <Brand />
          </div>
          <NavList signedIn={signedIn} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <ReferralAnnouncement />

      <main className="paper-grain min-h-screen">{children}{settings.footer && <footer className="border-t border-border px-5 py-6 text-center text-sm text-muted-foreground">{String(settings.footer)}</footer>}</main>
    </div>
  );
}
