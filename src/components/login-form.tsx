"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/provider";
import { saveSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/cn";

const USERNAME_KEY = "bm-username";

export function LoginForm() {
  const { t } = useLanguage();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(USERNAME_KEY);
        if (saved) {
          setUsername(saved);
          setRemember(true);
        }
      } catch {
        // Storage can be unavailable.
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const enter = async (
    userUsername: string,
    userPassword: string,
    rememberMe: boolean,
  ) => {
    setLoading(true);
    setNotice(null);
    // Login bilan ham kirish uchun Supabase'ga email ko'rinishida uzatamiz.
    const login = userUsername.trim();
    const email = login.includes("@")
      ? login
      : `${login.toLowerCase()}@bus.local`;
    const result =
      mode === "signup"
        ? await supabase.auth.signUp({
            email,
            password: userPassword,
            options: { data: { login } },
          })
        : await supabase.auth.signInWithPassword({
            email,
            password: userPassword,
          });
    const { data, error: authError } = result;

    if (mode === "signup" && !authError && data.user && !data.session) {
      setLoading(false);
      setNotice(
        "Hisob yaratildi. Email tasdiqlangach (yoki administrator tasdiqlagach) kirish mumkin.",
      );
      return;
    }

    if (authError || !data.user) {
      setLoading(false);
      if (authError && /confirm/i.test(authError.message)) {
        setNotice("Email hali tasdiqlanmagan.");
      } else {
        setError(t.login.errorInvalid);
        setShakeKey((value) => value + 1);
      }
      return;
    }

    const name =
      (data.user.user_metadata?.full_name as string | undefined) ??
      (data.user.user_metadata?.name as string | undefined) ??
      (data.user.user_metadata?.login as string | undefined) ??
      email;
    saveSession({ username: email, name, role: "admin" }, rememberMe);
    try {
      if (rememberMe) {
        window.localStorage.setItem(USERNAME_KEY, login);
      } else {
        window.localStorage.removeItem(USERNAME_KEY);
      }
      window.sessionStorage.setItem("bm-intro", "1");
    } catch {
      // Storage can be unavailable; the dashboard simply skips the intro.
    }
    router.push("/dashboard");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError(t.login.errorEmpty);
      setShakeKey((value) => value + 1);
      return;
    }

    void enter(username, password, remember);
  };

  const inputClass = (hasError: boolean) =>
    cn(
      "h-11 w-full rounded-xl bg-black/20 text-sm text-white placeholder:text-white/50 transition outline-none focus:ring-2 sm:h-12",
      hasError ? "bg-white/[0.08] focus:ring-white/25" : "focus:ring-white/10",
    );

  return (
    <div className="relative w-full max-w-[440px]">
      <div className="relative">
        <form
          onSubmit={handleSubmit}
          className="relative mt-5 space-y-3 sm:mt-7 sm:space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="username"
              className="mb-1 block text-[11px] font-medium text-slate-400 sm:mb-1.5 sm:text-xs"
            >
              {t.login.username}
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError(null);
                }}
                placeholder={t.login.usernamePlaceholder}
                aria-invalid={Boolean(error)}
                className={cn(inputClass(Boolean(error)), "pl-10.5 pr-4")}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-[11px] font-medium text-slate-400 sm:mb-1.5 sm:text-xs"
            >
              {t.login.password}
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError(null);
                }}
                placeholder={t.login.passwordPlaceholder}
                aria-invalid={Boolean(error)}
                className={cn(inputClass(Boolean(error)), "pl-10.5 pr-12")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={t.login.password}
                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-white/5 hover:text-slate-300"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <label className="group flex cursor-pointer select-none items-center gap-2.5 text-[11px] text-slate-400 sm:text-xs">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "grid size-4.5 place-items-center rounded-[5px] border transition",
                  "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400/50",
                  remember
                    ? "border-brand-400 bg-brand-500"
                    : "border-white/15 bg-white/5 group-hover:border-white/25",
                )}
              >
                {remember && (
                  <Check className="size-3 text-night-950" strokeWidth={3.2} />
                )}
              </span>
              {t.login.remember}
            </label>

            <button
              type="button"
              onClick={() => setShowForgotHint((value) => !value)}
              aria-expanded={showForgotHint}
              className="text-xs font-medium text-slate-500 transition hover:text-brand-300"
            >
              {t.login.forgot}
            </button>
          </div>

          {showForgotHint && (
            <div className="rounded-xl bg-white/[0.07] px-3 py-2.5 text-[11px] leading-relaxed text-white/80">
              {t.login.forgotHint}
            </div>
          )}

          {error && (
            <div
              key={shakeKey}
              role="alert"
              className="animate-shake flex items-start gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-xs leading-relaxed text-white"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty(
                "--mx",
                `${event.clientX - rect.left}px`,
              );
              event.currentTarget.style.setProperty(
                "--my",
                `${event.clientY - rect.top}px`,
              );
            }}
            onPointerLeave={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--mx", `${rect.width / 2}px`);
              event.currentTarget.style.setProperty("--my", `${rect.height / 2}px`);
            }}
            className="login-submit group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-white/[0.06] text-sm font-bold text-white transition hover:bg-white/[0.14] active:scale-[0.99] disabled:cursor-wait disabled:opacity-80 sm:h-12"
          >
            <span className="login-submit-glow pointer-events-none absolute inset-0" />
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {t.login.signingIn}
              </>
            ) : (
              <>
                {mode === "signin" ? t.login.signIn : "Roʼyxatdan ötiş"}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>

          {notice && (
            <div className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-white/80">
              {notice}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setMode((current) => (current === "signin" ? "signup" : "signin"));
              setError(null);
              setNotice(null);
            }}
            className="mt-1 w-full text-center text-xs text-slate-400 transition hover:text-white"
          >
            {mode === "signin" ? (
              <>
                Hisobingiz yöqmi?{" "}
                <span className="font-semibold text-brand-300 underline underline-offset-4">
                  Roʼyxatdan ötiş
                </span>
              </>
            ) : (
              <>
                Hisobingiz bormi?{" "}
                <span className="font-semibold text-brand-300 underline underline-offset-4">
                  Kiriş
                </span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
