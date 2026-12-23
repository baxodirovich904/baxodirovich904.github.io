"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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
  const [step, setStep] = useState<"auth" | "profile">("auth");
  const [pendingEmail, setPendingEmail] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileBirth, setProfileBirth] = useState("");
  const [profilePhone, setProfilePhone] = useState("");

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
      setNotice(t.login.signUpNotice);
      return;
    }

    if (authError || !data.user) {
      setLoading(false);
      if (authError && /confirm/i.test(authError.message)) {
        setNotice(t.login.emailNotConfirmed);
      } else {
        setError(t.login.errorInvalid);
        setShakeKey((value) => value + 1);
      }
      return;
    }

    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    const name =
      (meta.full_name as string | undefined) ??
      (meta.name as string | undefined) ??
      (meta.login as string | undefined) ??
      email;
    // Profil to'liq bo'lmasa, avval ma'lumotlarni to'ldirish oynasi chiqadi.
    if (!meta.full_name || !meta.birth_date || !meta.phone) {
      setLoading(false);
      setPendingEmail(data.user.email ?? email);
      setProfileName(String(meta.full_name ?? ""));
      setProfileBirth(String(meta.birth_date ?? ""));
      setProfilePhone(String(meta.phone ?? ""));
      setStep("profile");
      return;
    }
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

  const completeProfile = async () => {
    setError(null);
    const name = profileName.trim();
    const birth = profileBirth.trim();
    const phone = profilePhone.trim();
    if (!name || !birth || !phone) {
      setError(t.login.errorEmpty);
      setShakeKey((value) => value + 1);
      return;
    }
    const dateMatch = birth.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    const validDate =
      dateMatch &&
      Number(dateMatch[1]) >= 1 &&
      Number(dateMatch[1]) <= 31 &&
      Number(dateMatch[2]) >= 1 &&
      Number(dateMatch[2]) <= 12 &&
      Number(dateMatch[3]) >= 1900 &&
      Number(dateMatch[3]) <= new Date().getFullYear();
    if (!validDate) {
      setError(t.login.profileDateFormat);
      setShakeKey((value) => value + 1);
      return;
    }
    if (phone.replace(/\D/g, "").length < 9) {
      setError(t.login.profilePhoneInvalid);
      setShakeKey((value) => value + 1);
      return;
    }
    setLoading(true);
    const { data, error: updateError } = await supabase.auth.updateUser({
      data: { full_name: name, birth_date: birth, phone },
    });
    if (updateError || !data.user) {
      setLoading(false);
      setError(t.login.savingProfileFailed);
      return;
    }
    const email = data.user.email ?? pendingEmail;
    saveSession({ username: email, name, role: "admin" }, remember);
    try {
      window.sessionStorage.setItem("bm-intro", "1");
    } catch {
      // Storage can be unavailable.
    }
    router.push("/dashboard");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (step === "profile") {
      void completeProfile();
      return;
    }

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
          {step === "profile" ? (
            <div key="profile" className="animate-fade-up space-y-3 sm:space-y-4">
              <p className="text-center text-xs text-slate-400">
                {t.login.profileHint}
              </p>
              <div>
                <label
                  htmlFor="p-name"
                  className="mb-1 block text-[11px] font-medium text-slate-400 sm:mb-1.5 sm:text-xs"
                >
                  {t.login.profileName}
                </label>
                <input
                  id="p-name"
                  value={profileName}
                  onChange={(event) => {
                    setProfileName(event.target.value);
                    setError(null);
                  }}
                  placeholder={t.login.profileNamePlaceholder}
                  className={cn(inputClass(Boolean(error)), "px-4")}
                />
              </div>
              <div>
                <label
                  htmlFor="p-birth"
                  className="mb-1 block text-[11px] font-medium text-slate-400 sm:mb-1.5 sm:text-xs"
                >
                  {t.login.profileBirth}
                </label>
                <input
                  id="p-birth"
                  value={profileBirth}
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(event) => {
                    // Nuqtalar avtomatik qo'yiladi: 12032005 -> 12.03.2005
                    const digits = event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 8);
                    const parts = [
                      digits.slice(0, 2),
                      digits.slice(2, 4),
                      digits.slice(4, 8),
                    ].filter(Boolean);
                    setProfileBirth(parts.join("."));
                    setError(null);
                  }}
                  placeholder={t.login.profileBirthPlaceholder}
                  className={cn(inputClass(Boolean(error)), "px-4")}
                />
              </div>
              <div>
                <label
                  htmlFor="p-phone"
                  className="mb-1 block text-[11px] font-medium text-slate-400 sm:mb-1.5 sm:text-xs"
                >
                  {t.login.profilePhone}
                </label>
                <input
                  id="p-phone"
                  value={profilePhone}
                  inputMode="tel"
                  onChange={(event) => {
                    // +998 90-123-45-67 ko'rinishiga avtomatik keltiriladi.
                    let digits = event.target.value.replace(/\D/g, "");
                    if (digits.startsWith("998")) {
                      digits = digits.slice(3);
                    }
                    digits = digits.slice(0, 9);
                    const parts = [
                      digits.slice(0, 2),
                      digits.slice(2, 5),
                      digits.slice(5, 7),
                      digits.slice(7, 9),
                    ].filter(Boolean);
                    setProfilePhone(
                      digits ? `+998 ${parts.join("-")}` : "",
                    );
                    setError(null);
                  }}
                  placeholder={t.login.profilePhonePlaceholder}
                  className={cn(inputClass(Boolean(error)), "px-4")}
                />
              </div>
            </div>
          ) : (
          <>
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
          </>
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
                {step === "profile"
                  ? t.login.profileSubmit
                  : mode === "signin"
                    ? t.login.signIn
                    : t.login.signUp}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>

          {step === "profile" && (
            <button
              type="button"
              onClick={() => {
                setStep("auth");
                setError(null);
              }}
              className="flex w-full items-center justify-center gap-1.5 text-xs text-slate-400 transition hover:text-white"
            >
              <ArrowLeft className="size-3.5" />
              {t.login.back}
            </button>
          )}

          {notice && (
            <div className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-white/80">
              {notice}
            </div>
          )}

          {step === "auth" && (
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
                {t.login.noAccount}{" "}
                <span className="font-semibold text-brand-300 underline underline-offset-4">
                  {t.login.signUp}
                </span>
              </>
            ) : (
              <>
                {t.login.haveAccount}{" "}
                <span className="font-semibold text-brand-300 underline underline-offset-4">
                  {t.login.signInShort}
                </span>
              </>
            )}
          </button>
          )}
        </form>
      </div>
    </div>
  );
}
