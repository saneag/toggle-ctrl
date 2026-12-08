import { useEffect, useRef, useState } from "react";

import { Link } from "react-router-dom";

import { Ellipsis } from "lucide-react";

import { PlanBadge } from "./plan-badge.js";
import type { SidebarAccountPanelProps } from "./sidebar.types.js";
import { Button } from "./ui/button.js";

export function SidebarAccountPanel({ user, onLogout }: SidebarAccountPanelProps) {
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAccountMenuOpen) return;

    function closeOnOutsideClick(event: MouseEvent) {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setIsAccountMenuOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsAccountMenuOpen(false);
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isAccountMenuOpen]);

  return (
    <div className="mt-5 hidden space-y-3 md:block">
      <Link
        to="/help"
        aria-label="Need a hand? Visit our help center"
        className="border-border/60 hover:border-primary/40 hover:bg-secondary/50 focus-visible:ring-ring block rounded-xl border bg-white/45 px-3 py-3 text-center transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="border-border text-muted-foreground mx-auto mb-2 grid size-7 place-items-center rounded-full border text-sm font-medium">
          ?
        </span>
        <p className="text-foreground text-sm font-medium">Need a hand?</p>
        <small className="text-muted-foreground mt-1 block text-xs">Visit our help center</small>
      </Link>

      <div
        className="border-border/60 relative rounded-xl border bg-white/60 p-3 text-center"
        ref={accountMenuRef}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground absolute top-1.5 right-1.5"
          onClick={() => setIsAccountMenuOpen((open) => !open)}
          aria-label="Account options"
          aria-expanded={isAccountMenuOpen}
          aria-haspopup="menu"
        >
          <Ellipsis aria-hidden="true" className="size-4" />
        </Button>
        <span className="bg-secondary text-secondary-foreground mx-auto mb-2 grid size-9 place-items-center rounded-full text-sm font-semibold">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
        <p className="text-foreground truncate text-sm font-semibold">{user.name}</p>
        <Link
          aria-label="View your plan and limits"
          className="mt-1 inline-block"
          to="/settings/plan"
        >
          <PlanBadge user={user} />
        </Link>
        <small className="text-muted-foreground mt-0.5 block truncate text-xs">{user.email}</small>
        {isAccountMenuOpen && (
          <div
            className="border-border bg-card absolute right-0 bottom-full z-30 mb-2 min-w-36 rounded-lg border p-1 text-left shadow-lg"
            role="menu"
          >
            <Button asChild className="w-full justify-start" role="menuitem" variant="ghost">
              <Link to="/settings" onClick={() => setIsAccountMenuOpen(false)}>
                Account settings
              </Link>
            </Button>
            <Button asChild className="w-full justify-start" role="menuitem" variant="ghost">
              <Link to="/settings/plan" onClick={() => setIsAccountMenuOpen(false)}>
                Plan and limits
              </Link>
            </Button>
            <Button
              className="w-full justify-start"
              onClick={() => {
                setIsAccountMenuOpen(false);
                onLogout();
              }}
              role="menuitem"
              variant="ghost"
            >
              Sign out
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
