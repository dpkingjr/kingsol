"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { logout } from "@/app/actions/auth";
import { useSessionUser } from "./SessionUser";

/** An extra entry for the menu's Admin section, supplied by the page (e.g. "Test win" in a game). */
export interface AdminAction {
  label: string;
  title?: string;
  onSelect: () => void;
}

interface Props {
  adminActions?: AdminAction[];
}

/** "Sign in" for guests; for signed-in players, a dropdown with account, admin tools and sign-out. */
export function UserMenu({ adminActions = [] }: Props) {
  const user = useSessionUser();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on a click outside the menu or on Escape (returning focus to the trigger).
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) {
    const next = pathname && pathname !== "/login" ? `?next=${encodeURIComponent(pathname)}` : "";
    return (
      <Link className="button-link" href={`/login${next}`}>
        Sign in
      </Link>
    );
  }

  const isAdmin = user.role === "admin";
  const close = () => setOpen(false);

  return (
    <div className={`user-menu${open ? " open" : ""}`} ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="user-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for ${user.displayName}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden>
          {user.displayName.slice(0, 1).toUpperCase()}
        </span>
        <span className="user-name">{user.displayName}</span>
        <span className="caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && (
        <div className="menu" role="menu" id={menuId}>
          <p className="menu-who">
            Signed in as <strong>{user.username}</strong>
            {isAdmin && <span className="badge">admin</span>}
          </p>
          <Link href="/account" role="menuitem" onClick={close}>
            Account &amp; stats
          </Link>
          {isAdmin && (
            <div className="menu-section" role="group" aria-label="Admin">
              <p className="menu-heading">Admin</p>
              <Link href="/admin/users" role="menuitem" onClick={close}>
                Manage users
              </Link>
              {adminActions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  role="menuitem"
                  title={a.title}
                  onClick={() => {
                    close();
                    a.onSelect();
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
          <div className="menu-section">
            <form action={logout}>
              <button type="submit" role="menuitem">
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
