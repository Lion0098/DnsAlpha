import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { API } from "@/lib/dns/contract";
import { getSettings, savePanelSettings } from "@/lib/dns/panel";
import { isUnauthorized } from "@/lib/dns/format";
import type { DnsOption, Settings } from "@/lib/dns/types";
import { Notice, Panel, fieldClass, labelClass, primaryBtn, quietBtn } from "@/components/panel";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "تنظیمات · DnsAlpha" }] }),
});

function SettingsPage() {
  return (
    <Panel>
      <SettingsBody />
    </Panel>
  );
}

function SettingsBody() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [dns, setDns] = useState<DnsOption[]>([]);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    getSettings()
      .then((data) => {
        setSettings(data.settings);
        setDns(data.dns);
      })
      .catch((caught) => {
        setError(isUnauthorized(caught) ? "اول وارد شو." : "تنظیمات خوانده نشد.");
      });
  }, []);

  async function onSave(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const result = await savePanelSettings({
        data: {
          name: settings.name,
          announcement: settings.announcement,
          maintenance: settings.maintenance,
          minAppVersion: settings.minAppVersion,
          defaultDnsId: settings.defaultDnsId,
        },
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSettings(result.data);
      setOk("ذخیره شد.");
    } catch {
      setError("ذخیره تنظیمات انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setOk("کپی شد.");
      setError("");
    } catch {
      setError("کپی نشد. متن را دستی انتخاب کن.");
    }
  }

  if (!settings && !error) return <p className="text-xl text-muted">در حال خواندن…</p>;
  if (!settings) return <Notice tone="error">{error}</Notice>;

  const sample = {
    install_code: settings.installCode,
    username: "player1",
    password: "a-long-password",
    display_name: "پلیر",
    device_name: "Pixel 8",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">تنظیمات و API اندروید</h1>
        <p className="text-lg text-muted">اپ بعدی با همین آدرس و کد نصب وصل می‌شود.</p>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {ok ? <Notice tone="ok">{ok}</Notice> : null}

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="text-2xl font-extrabold">کد نصب</h2>
        <p dir="ltr" className="mt-2 text-left font-mono text-4xl font-bold tracking-widest text-primary">
          {settings.installCode}
        </p>
        <p className="mt-2 text-lg text-muted">کاربر اندروید این کد را همراه نام کاربری می‌فرستد تا به پنل تو وصل شود.</p>
        <button type="button" className={quietBtn + " mt-3"} onClick={() => copy(settings.installCode)}>
          کپی کد نصب
        </button>
      </section>

      <form className="space-y-4 rounded-2xl border border-border bg-surface p-4" onSubmit={onSave}>
        <label className="block">
          <span className={labelClass}>نام پنل</span>
          <input
            className={fieldClass}
            value={settings.name}
            onChange={(e) => setSettings({ ...settings, name: e.target.value })}
          />
        </label>
        <label className="block">
          <span className={labelClass}>اعلان داخل اپ</span>
          <textarea
            className={fieldClass + " min-h-28 py-3"}
            value={settings.announcement}
            onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
          />
        </label>
        <label className="block">
          <span className={labelClass}>حداقل نسخه اپ</span>
          <input
            className={fieldClass}
            dir="ltr"
            value={settings.minAppVersion}
            onChange={(e) => setSettings({ ...settings, minAppVersion: e.target.value })}
          />
        </label>
        <label className="block">
          <span className={labelClass}>DNS پیش‌فرض</span>
          <select
            className={fieldClass}
            value={settings.defaultDnsId ?? ""}
            onChange={(e) => setSettings({ ...settings, defaultDnsId: e.target.value || null })}
          >
            <option value="">بدون پیش‌فرض</option>
            {dns.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.enabled ? "" : " (خاموش)"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-12 items-center gap-3 text-lg">
          <input
            type="checkbox"
            className="size-6"
            checked={settings.maintenance}
            onChange={(e) => setSettings({ ...settings, maintenance: e.target.checked })}
          />
          حالت تعمیر: ثبت‌نام کاربر تازه بسته شود
        </label>
        <button className={primaryBtn} type="submit" disabled={busy}>
          {busy ? "در حال ذخیره…" : "ذخیره تنظیمات"}
        </button>
      </form>

      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <h2 className="text-2xl font-extrabold">قرارداد اپ اندروید</h2>
        <p className="text-lg">
          پایه: <bdi dir="ltr" className="font-mono">{origin || "…"}</bdi>
        </p>
        <button type="button" className={quietBtn} onClick={() => copy(origin)}>
          کپی آدرس پایه
        </button>
        <ul className="space-y-2 text-lg">
          <li><bdi dir="ltr" className="font-mono">POST {API.register}</bdi> ثبت‌نام</li>
          <li><bdi dir="ltr" className="font-mono">POST {API.login}</bdi> ورود و گرفتن توکن</li>
          <li><bdi dir="ltr" className="font-mono">GET {API.bootstrap}</bdi> فهرست DNS فعال، اعلان، کاربر</li>
          <li><bdi dir="ltr" className="font-mono">POST {API.select}</bdi> انتخاب DNS با فیلد dns_id</li>
          <li><bdi dir="ltr" className="font-mono">POST {API.heartbeat}</bdi> گزارش پینگ: ping_ms، dns_id، game، network، app_version</li>
          <li><bdi dir="ltr" className="font-mono">POST {API.logout}</bdi> خروج</li>
        </ul>
        <p className="text-lg">
          بعد از ورود، هدر بفرست:{" "}
          <bdi dir="ltr" className="font-mono">
            {"Authorization: Bearer <token>"}
          </bdi>
        </p>
        <p className="text-lg text-muted">نمونهٔ بدنهٔ ثبت‌نام:</p>
        <pre dir="ltr" className="overflow-x-auto rounded-2xl bg-bg p-4 text-left font-mono text-base text-fg">
          {JSON.stringify(sample, null, 2)}
        </pre>
        <p className="text-lg text-muted">
          پاسخ ورود شامل token، user، settings و dns است. هر DNS فیلد primary و secondary دارد. اپ باید همان IP را روی دستگاه تنظیم کند.
        </p>
      </section>
    </div>
  );
}
