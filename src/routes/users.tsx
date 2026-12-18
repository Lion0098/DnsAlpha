import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getUsers, removeAppUser, saveAppUser } from "@/lib/dns/panel";
import { formatNum, formatWhen, isUnauthorized } from "@/lib/dns/format";
import type { AppUserRow, DnsOption, UserInput } from "@/lib/dns/types";
import { EditorDialog } from "@/components/editor-dialog";
import { Notice, Panel, dangerBtn, fieldClass, labelClass, primaryBtn, quietBtn } from "@/components/panel";

export const Route = createFileRoute("/users")({
  component: UsersPage,
  head: () => ({ meta: [{ title: "کاربران · DnsAlpha" }] }),
});

const EMPTY: UserInput = {
  username: "",
  displayName: "",
  password: "",
  status: "active",
  plan: "free",
  selectedDnsId: null,
  notes: "",
};

function UsersPage() {
  return (
    <Panel>
      <UsersBody />
    </Panel>
  );
}

function UsersBody() {
  const [users, setUsers] = useState<AppUserRow[] | null>(null);
  const [dns, setDns] = useState<DnsOption[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<UserInput | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload(next = query) {
    const data = await getUsers({ data: next });
    setUsers(data.users);
    setDns(data.dns);
  }

  useEffect(() => {
    reload("").catch((caught) => {
      setError(isUnauthorized(caught) ? "اول وارد شو." : "فهرست کاربران خوانده نشد.");
    });
    // first load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveAppUser({ data: draft });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft(null);
      await reload();
    } catch {
      setError("ذخیره کاربر انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(user: AppUserRow) {
    if (!window.confirm(`کاربر ${user.username} حذف شود؟`)) return;
    const result = await removeAppUser({ data: { id: user.id } });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">کاربران اپ</h1>
          <p className="text-lg text-muted">حساب‌هایی که اندروید با آن‌ها وصل می‌شود. رمز فقط به شکل درهم ذخیره می‌شود.</p>
        </div>
        <button type="button" className={primaryBtn} onClick={() => setDraft(EMPTY)}>
          کاربر تازه
        </button>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          reload().catch(() => setError("جستجو انجام نشد."));
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">جستجوی کاربر</span>
          <input
            className={fieldClass}
            value={query}
            placeholder="نام کاربری یا نام نمایشی"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button className={quietBtn} type="submit">
          جستجو
        </button>
      </form>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!users ? <p className="text-xl text-muted">در حال خواندن…</p> : null}
      {users && users.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface px-4 py-8 text-lg text-muted">
          هنوز کاربری نیست. یکی بساز تا قبل از اپ هم بتوانی تست کنی.
        </p>
      ) : null}
      <ul className="grid gap-3">
        {users?.map((user) => (
          <li key={user.id} className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold">{user.displayName}</h2>
                <p dir="ltr" className="text-left font-mono text-lg">
                  {user.username}
                </p>
              </div>
              <p className="text-lg">
                {user.status === "active" ? "آزاد" : "مسدود"} · {user.plan === "pro" ? "پرو" : "رایگان"}
              </p>
            </div>
            <p className="mt-2 text-lg">
              DNS: {user.selectedDnsName || "انتخاب نشده"}
              {user.lastPingMs != null ? ` · آخرین پینگ ${formatNum(user.lastPingMs)} میلی‌ثانیه` : ""}
            </p>
            <p className="text-base text-muted">
              {user.lastGame ? `بازی: ${user.lastGame} · ` : ""}
              {user.deviceName ? `دستگاه: ${user.deviceName} · ` : ""}
              {user.appVersion ? `نسخه ${user.appVersion} · ` : ""}
              آخرین دیدار {formatWhen(user.lastSeenAt)}
            </p>
            {user.notes ? <p className="mt-2 text-base text-muted">{user.notes}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className={quietBtn}
                onClick={() =>
                  setDraft({
                    id: user.id,
                    username: user.username,
                    displayName: user.displayName,
                    password: "",
                    status: user.status,
                    plan: user.plan,
                    selectedDnsId: user.selectedDnsId,
                    notes: user.notes,
                  })
                }
              >
                ویرایش
              </button>
              <button type="button" className={dangerBtn} onClick={() => onDelete(user)}>
                حذف
              </button>
            </div>
          </li>
        ))}
      </ul>

      <EditorDialog open={draft != null} title={draft?.id ? "ویرایش کاربر" : "کاربر تازه"} onClose={() => setDraft(null)}>
        {draft ? (
          <form className="space-y-4" onSubmit={onSave}>
            <label className="block">
              <span className={labelClass}>نام کاربری</span>
              <input
                className={fieldClass}
                dir="ltr"
                value={draft.username}
                autoComplete="off"
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              />
            </label>
            <label className="block">
              <span className={labelClass}>نام نمایشی</span>
              <input
                className={fieldClass}
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
              />
            </label>
            <label className="block">
              <span className={labelClass}>{draft.id ? "رمز تازه (خالی = بدون تغییر)" : "رمز"}</span>
              <input
                className={fieldClass}
                dir="ltr"
                type="password"
                autoComplete="new-password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              />
            </label>
            <label className="block">
              <span className={labelClass}>وضعیت</span>
              <select className={fieldClass} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                <option value="active">آزاد</option>
                <option value="suspended">مسدود</option>
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>طرح</span>
              <select className={fieldClass} value={draft.plan} onChange={(e) => setDraft({ ...draft, plan: e.target.value })}>
                <option value="free">رایگان</option>
                <option value="pro">پرو</option>
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>DNS اختصاصی</span>
              <select
                className={fieldClass}
                value={draft.selectedDnsId ?? ""}
                onChange={(e) => setDraft({ ...draft, selectedDnsId: e.target.value || null })}
              >
                <option value="">انتخاب نشده</option>
                {dns.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.enabled ? "" : " (خاموش)"}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>یادداشت مدیر</span>
              <textarea
                className={fieldClass + " min-h-28 py-3"}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button className={primaryBtn} disabled={busy} type="submit">
                {busy ? "در حال ذخیره…" : "ذخیره"}
              </button>
              <button className={quietBtn} type="button" onClick={() => setDraft(null)}>
                انصراف
              </button>
            </div>
          </form>
        ) : null}
      </EditorDialog>
    </div>
  );
}
