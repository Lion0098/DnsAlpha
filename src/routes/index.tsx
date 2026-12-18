import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getDashboard } from "@/lib/dns/panel";
import { formatNum, formatWhen, isUnauthorized } from "@/lib/dns/format";
import type { DashboardData } from "@/lib/dns/types";
import { PingChart } from "@/components/ping-chart";
import { Notice, Panel, primaryBtn } from "@/components/panel";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({ meta: [{ title: "خانه · DnsAlpha" }] }),
});

function HomePage() {
  return (
    <Panel>
      <HomeBody />
    </Panel>
  );
}

function HomeBody() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getDashboard()
      .then((next) => {
        if (alive) setData(next);
      })
      .catch((caught) => {
        if (!alive) return;
        setError(isUnauthorized(caught) ? "اول وارد شو." : "خواندن خانه انجام نشد.");
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="text-xl text-muted">در حال چیدن خانه…</p>;

  const stats = [
    { label: "DNS فعال", value: formatNum(data.dnsCount), hint: "همین‌ها به اپ می‌روند" },
    { label: "کاربران اپ", value: formatNum(data.userCount), hint: `${formatNum(data.activeUsers)} حساب آزاد` },
    { label: "آنلاین ۲۴ ساعت", value: formatNum(data.onlineDay), hint: "ضربان اخیر" },
    {
      label: "میانگین پینگ",
      value: data.avgPing == null ? "—" : formatNum(data.avgPing),
      hint: data.avgPing == null ? "هنوز عددی نیست" : "میلی‌ثانیه، ۲۴ ساعت",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{data.settings.name}</h1>
          <p className="mt-1 text-lg text-muted">کد نصب اپ: <bdi dir="ltr" className="font-mono text-fg">{data.settings.installCode}</bdi></p>
        </div>
        <Link to="/settings" className={primaryBtn}>
          کد و API
        </Link>
      </div>

      {data.settings.maintenance ? (
        <Notice tone="error">حالت تعمیر روشن است. ثبت‌نام کاربر جدید بسته است.</Notice>
      ) : null}
      {data.settings.announcement ? (
        <p className="rounded-2xl border border-border bg-surface px-4 py-3 text-lg">{data.settings.announcement}</p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <article key={stat.label} className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-base text-muted">{stat.label}</p>
            <p className="mt-1 text-4xl font-extrabold text-amber">{stat.value}</p>
            <p className="mt-1 text-base text-muted">{stat.hint}</p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="mb-3 text-2xl font-extrabold">پینگ هفت روز</h2>
        <PingChart series={data.series} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-2xl font-extrabold">سه قدم</h2>
          <ol className="list-decimal space-y-3 pe-5 text-lg">
            <li>سرورهای DNS را چک کن یا مال خودت را اضافه کن.</li>
            <li>کد نصب را از تنظیمات بردار. اپ با همین کد به پنل تو وصل می‌شود.</li>
            <li>کاربر را خودت بساز، یا بگذار از داخل اپ ثبت‌نام کند.</li>
          </ol>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-2xl font-extrabold">آخرین ضربان‌ها</h2>
          {data.recent.length === 0 ? (
            <p className="text-lg text-muted">هنوز فعالیتی نیست.</p>
          ) : (
            <ul className="space-y-3">
              {data.recent.map((row) => (
                <li key={row.id} className="border-b border-border pb-3 last:border-0">
                  <p className="text-lg font-semibold">{row.username}</p>
                  <p className="text-base text-muted">
                    {row.dnsName || "بدون DNS"} · {row.game || "بدون بازی"} ·{" "}
                    {row.pingMs == null ? "پینگ نامشخص" : `${formatNum(row.pingMs)} میلی‌ثانیه`}
                  </p>
                  <p className="text-base text-muted">{formatWhen(row.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
