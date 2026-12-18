import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { authClient, GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Mark } from "@/components/mark";
import { fieldClass, labelClass, Notice, primaryBtn, quietBtn } from "@/components/panel";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({ meta: [{ title: "ورود مدیر · DnsAlpha" }] }),
});

function faAuth(message: string): string {
  if (/already|exist/i.test(message)) return "این ایمیل قبلاً ثبت شده.";
  if (/invalid email/i.test(message)) return "ایمیل درست نیست.";
  if (/password/i.test(message) && /short|least|8/i.test(message)) {
    return "رمز باید حداقل ۸ کاراکتر باشد.";
  }
  if (/invalid|credential|user not found/i.test(message)) return "ایمیل یا رمز اشتباه است.";
  return message || "انجام نشد. دوباره تلاش کن.";
}

function LoginPage() {
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("یک ایمیل درست بنویس.");
      return;
    }
    if (password.length < 8) {
      setError("رمز باید حداقل ۸ کاراکتر باشد.");
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === "up"
          ? await authClient.signUp.email({ email, password, name: name.trim() || "مدیر" })
          : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(faAuth(result.error.message ?? ""));
        return;
      }
      window.location.assign("/");
    } catch (caught) {
      setError(faAuth(caught instanceof Error ? caught.message : ""));
    } finally {
      setBusy(false);
    }
  }

  if (isPending) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-xl text-muted">در حال بررسی ورود…</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="grid min-h-screen place-items-center px-6">
        <div className="w-full max-w-md space-y-4 text-center">
          <p className="text-2xl font-extrabold">وارد شده‌ای</p>
          <Link to="/" className={primaryBtn}>
            رفتن به پنل
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <Mark className="size-14" />
        <div>
          <h1 className="text-3xl font-extrabold">DnsAlpha</h1>
          <p className="text-lg text-muted">ورود مدیر پنل DNS</p>
        </div>
      </div>
      <p className="text-lg">
        از اینجا DNSهایی را می‌گذاری که اپ اندروید به کاربرها می‌دهد تا پینگ بازی بهتر شود.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={mode === "up" ? primaryBtn : quietBtn} onClick={() => setMode("up")}>
          ثبت‌نام
        </button>
        <button type="button" className={mode === "in" ? primaryBtn : quietBtn} onClick={() => setMode("in")}>
          ورود
        </button>
      </div>
      <form className="space-y-4" onSubmit={onSubmit}>
        {mode === "up" ? (
          <label className="block">
            <span className={labelClass}>نام</span>
            <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        ) : null}
        <label className="block">
          <span className={labelClass}>ایمیل</span>
          <input
            className={fieldClass}
            dir="ltr"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="block">
          <span className={labelClass}>رمز</span>
          <input
            className={fieldClass}
            dir="ltr"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "up" ? "new-password" : "current-password"}
          />
        </label>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <button className={primaryBtn + " w-full"} type="submit" disabled={busy}>
          {busy ? "صبر کن…" : mode === "up" ? "ساخت حساب مدیر" : "ورود به پنل"}
        </button>
      </form>
      <div className="space-y-2">
        <p className="text-base text-muted">یا با این حساب‌ها</p>
        {GROK_PROVIDERS.map((provider) => (
          <button
            key={provider.providerId}
            type="button"
            className={quietBtn + " w-full"}
            onClick={() => signIn(provider.providerId, { callbackURL: "/" })}
          >
            ادامه با {provider.label === "Google" ? "گوگل" : provider.label === "X" ? "ایکس" : provider.label}
          </button>
        ))}
      </div>
    </main>
  );
}
