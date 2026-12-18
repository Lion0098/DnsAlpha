import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getDnsList, removeDnsProfile, saveDnsProfile, toggleDnsProfile } from "@/lib/dns/panel";
import { categoryLabel, formatNum, isUnauthorized } from "@/lib/dns/format";
import type { DnsInput, DnsProfile } from "@/lib/dns/types";
import { EditorDialog } from "@/components/editor-dialog";
import { Notice, Panel, dangerBtn, fieldClass, labelClass, primaryBtn, quietBtn } from "@/components/panel";

export const Route = createFileRoute("/dns")({
  component: DnsPage,
  head: () => ({ meta: [{ title: "سرورهای DNS · DnsAlpha" }] }),
});

const EMPTY: DnsInput = {
  name: "",
  primaryDns: "",
  secondaryDns: "",
  dotHost: "",
  category: "gaming",
  games: "",
  region: "",
  priority: 50,
  enabled: true,
  notes: "",
  expectedPingMs: null,
};

function DnsPage() {
  return (
    <Panel>
      <DnsBody />
    </Panel>
  );
}

function DnsBody() {
  const [rows, setRows] = useState<DnsProfile[] | null>(null);
  const [defaultId, setDefaultId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<DnsInput | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const data = await getDnsList();
    setRows(data.rows);
    setDefaultId(data.defaultDnsId);
  }

  useEffect(() => {
    reload().catch((caught) => {
      setError(isUnauthorized(caught) ? "اول وارد شو." : "فهرست DNS خوانده نشد.");
    });
  }, []);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveDnsProfile({ data: draft });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft(null);
      await reload();
    } catch {
      setError("ذخیره DNS انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function onToggle(row: DnsProfile) {
    setError("");
    const result = await toggleDnsProfile({ data: { id: row.id, enabled: !row.enabled } });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await reload();
  }

  async function onDelete(row: DnsProfile) {
    if (!window.confirm(`«${row.name}» حذف شود؟`)) return;
    const result = await removeDnsProfile({ data: { id: row.id } });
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
          <h1 className="text-3xl font-extrabold">سرورهای DNS</h1>
          <p className="text-lg text-muted">فقط موردهای فعال به اپ اندروید می‌رسند.</p>
        </div>
        <button type="button" className={primaryBtn} onClick={() => setDraft(EMPTY)}>
          DNS تازه
        </button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!rows ? <p className="text-xl text-muted">در حال خواندن…</p> : null}
      <ul className="grid gap-3">
        {rows?.map((row) => (
          <li key={row.id} className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-base text-muted">
                  {categoryLabel(row.category)}
                  {row.region ? ` · ${row.region}` : ""}
                  {row.id === defaultId ? " · پیش‌فرض" : ""}
                  {row.enabled ? "" : " · خاموش"}
                </p>
                <h2 className="text-2xl font-extrabold">{row.name}</h2>
              </div>
              <button
                type="button"
                className={row.enabled ? primaryBtn : quietBtn}
                aria-pressed={row.enabled}
                onClick={() => onToggle(row)}
              >
                {row.enabled ? "فعال" : "خاموش"}
              </button>
            </div>
            <p dir="ltr" className="mt-3 text-left font-mono text-lg">
              {row.primaryDns} · {row.secondaryDns}
            </p>
            {row.dotHost ? (
              <p className="mt-1 text-base text-muted">
                DoT: <bdi dir="ltr" className="font-mono text-fg">{row.dotHost}</bdi>
              </p>
            ) : null}
            {row.games ? <p className="mt-2 text-lg">{row.games}</p> : null}
            {row.notes ? <p className="mt-1 text-base text-muted">{row.notes}</p> : null}
            <p className="mt-2 text-base text-amber">
              اولویت {formatNum(row.priority)}
              {row.expectedPingMs != null ? ` · پینگ حدودی ${formatNum(row.expectedPingMs)} میلی‌ثانیه` : ""}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={quietBtn} onClick={() => setDraft(row)}>
                ویرایش
              </button>
              <button type="button" className={dangerBtn} onClick={() => onDelete(row)}>
                حذف
              </button>
            </div>
          </li>
        ))}
      </ul>

      <EditorDialog
        open={draft != null}
        title={draft?.id ? "ویرایش DNS" : "DNS تازه"}
        onClose={() => setDraft(null)}
      >
        {draft ? (
          <form className="space-y-4" onSubmit={onSave}>
            <Field label="نام" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
            <Field label="DNS اصلی" dir="ltr" value={draft.primaryDns} onChange={(primaryDns) => setDraft({ ...draft, primaryDns })} />
            <Field label="DNS دوم" dir="ltr" value={draft.secondaryDns} onChange={(secondaryDns) => setDraft({ ...draft, secondaryDns })} />
            <Field label="میزبان DoT (اختیاری)" dir="ltr" value={draft.dotHost} onChange={(dotHost) => setDraft({ ...draft, dotHost })} />
            <label className="block">
              <span className={labelClass}>دسته</span>
              <select
                className={fieldClass}
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              >
                <option value="gaming">بازی</option>
                <option value="streaming">استریم</option>
                <option value="general">عمومی</option>
                <option value="privacy">حریم خصوصی</option>
              </select>
            </label>
            <Field label="بازی‌ها" value={draft.games} onChange={(games) => setDraft({ ...draft, games })} />
            <Field label="منطقه" value={draft.region} onChange={(region) => setDraft({ ...draft, region })} />
            <Field
              label="اولویت (عدد کوچک‌تر بالاتر)"
              dir="ltr"
              value={String(draft.priority)}
              onChange={(value) => setDraft({ ...draft, priority: Number(value) || 1 })}
            />
            <Field
              label="پینگ حدودی، میلی‌ثانیه (اختیاری)"
              dir="ltr"
              value={draft.expectedPingMs == null ? "" : String(draft.expectedPingMs)}
              onChange={(value) =>
                setDraft({ ...draft, expectedPingMs: value.trim() === "" ? null : Number(value) })
              }
            />
            <label className="block">
              <span className={labelClass}>یادداشت</span>
              <textarea
                className={fieldClass + " min-h-28 py-3"}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>
            <label className="flex min-h-12 items-center gap-3 text-lg">
              <input
                type="checkbox"
                className="size-6"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              فعال باشد و به اپ برود
            </label>
            <div className="flex flex-wrap gap-2">
              <button className={primaryBtn} type="submit" disabled={busy}>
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

function Field({
  label,
  value,
  onChange,
  dir,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: "ltr";
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input className={fieldClass} dir={dir} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
