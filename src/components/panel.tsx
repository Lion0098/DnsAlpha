import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { RedirectToSignIn, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Mark } from "./mark";

const LINKS = [
  { to: "/", label: "خانه" },
  { to: "/dns", label: "سرورهای DNS" },
  { to: "/users", label: "کاربران" },
  { to: "/activity", label: "فعالیت" },
  { to: "/settings", label: "تنظیمات و API" },
] as const;

export function Panel({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const path = useRouterState({ select: (state) => state.location.pathname });

  if (isPending) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <p className="text-xl text-muted">در حال بررسی ورود…</p>
      </main>
    );
  }
  if (!user) return <RedirectToSignIn />;

  return (
    <div className="min-h-screen">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-ink"
      >
        پرش به محتوا
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-4">
          <Link to="/" className="flex items-center gap-3">
            <Mark />
            <span>
              <span className="block text-xl font-extrabold tracking-tight">DnsAlpha</span>
              <span className="block text-base text-muted">پنل DNS بازی</span>
            </span>
          </Link>
          <div className="ms-auto">
            <UserButton />
          </div>
        </div>
        <nav aria-label="بخش‌های پنل" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-4">
          {LINKS.map((link) => {
            const active = path === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? "page" : undefined}
                className={
                  "inline-flex min-h-12 shrink-0 items-center rounded-2xl px-4 text-base font-semibold " +
                  (active ? "bg-primary text-ink" : "bg-surface-2 text-fg")
                }
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main id="content" className="mx-auto max-w-6xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}

export function Notice({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        "rounded-2xl border px-4 py-3 text-lg " +
        (tone === "error"
          ? "border-danger bg-surface text-danger"
          : "border-primary bg-surface text-primary")
      }
    >
      {children}
    </p>
  );
}

export const fieldClass =
  "min-h-14 w-full rounded-2xl border border-border bg-bg px-4 text-lg text-fg";

export const labelClass = "mb-2 block text-base font-semibold text-fg";

export const primaryBtn =
  "inline-flex min-h-14 items-center justify-center rounded-2xl bg-primary px-5 text-lg font-bold text-ink disabled:opacity-60";

export const quietBtn =
  "inline-flex min-h-12 items-center justify-center rounded-2xl border border-border bg-surface-2 px-4 text-base font-semibold text-fg disabled:opacity-60";

export const dangerBtn =
  "inline-flex min-h-12 items-center justify-center rounded-2xl border border-danger px-4 text-base font-semibold text-danger disabled:opacity-60";
