import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getActivity } from "@/lib/dns/panel";
import { formatNum, formatWhen, isUnauthorized } from "@/lib/dns/format";
import type { HeartbeatRow } from "@/lib/dns/types";
import { Notice, Panel, fieldClass, quietBtn } from "@/components/panel";

export const Route = createFileRoute("/activity")({
  component: ActivityPage,
  head: () => ({ meta: [{ title: "فعالیت · DnsAlpha" }] }),
});

function ActivityPage() {
  return (
    <Panel>
      <ActivityBody />
    </Panel>
  );
}

function ActivityBody() {
  const [rows, setRows] = useState<HeartbeatRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  async function reload(next = query) {
    setRows(await getActivity({ data: next }));
  }

  useEffect(() => {
    reload("").catch((caught) => {
      setError(isUnauthorized(caught) ? "اول وارد شو." : "فعالیت خوانده نشد.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">فعالیت</h1>
        <p className="text-lg text-muted">هر بار که اپ پینگ را گزارش کند، اینجا می‌ماند. حداکثر ۱۰۰ مورد آخر.</p>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          reload().catch(() => setError("جستجو انجام نشد."));
        }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">جستجو در فعالیت</span>
          <input
            className={fieldClass}
            value={query}
            placeholder="نام کاربری یا نام بازی"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button className={quietBtn} type="submit">
          جستجو
        </button>
      </form>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!rows ? <p className="text-xl text-muted">در حال خواندن…</p> : null}
      {rows && rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface px-4 py-8 text-lg text-muted">
          فعالیتی ثبت نشده. بعد از وصل شدن اندروید، ضربان‌ها اینجا می‌آیند.
        </p>
      ) : null}
      <ul className="grid gap-3">
        {rows?.map((row) => (
          <li key={row.id} className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-xl font-extrabold">{row.username}</p>
            <p className="text-lg">
              {row.dnsName || "بدون DNS"} · {row.game || "بدون بازی"} · {row.network || "شبکه نامشخص"}
            </p>
            <p className="text-lg text-amber">
              {row.pingMs == null ? "پینگ نامشخص" : `${formatNum(row.pingMs)} میلی‌ثانیه`}
            </p>
            <p className="text-base text-muted">{formatWhen(row.createdAt)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
