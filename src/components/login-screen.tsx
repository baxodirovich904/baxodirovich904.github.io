"use client";

import { Logo } from "@/components/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginThemeButton } from "@/components/login-theme-button";
import { LoginForm } from "@/components/login-form";
import { BusScene } from "@/components/bus-scene";
import { IntroCurtain } from "@/components/intro-curtain";
import { useLanguage } from "@/lib/i18n/provider";

export function LoginScreen() {
  const { t } = useLanguage();

  return (
    <main className="login-scope relative flex h-dvh max-h-dvh w-full flex-col overflow-hidden overscroll-none bg-night-950 lg:block">
      <div className="pointer-events-none fixed inset-0">
        <div className="login-fon absolute inset-0" />
        <div className="bg-night-overlay absolute inset-0 bg-black/25" />
      </div>

      <div className="relative z-10 mx-auto flex h-full w-full max-w-[1500px] flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-8 sm:pt-6 lg:px-14 lg:py-8 xl:px-20">
        <header className="animate-fade-in relative z-20 flex shrink-0 items-center justify-between gap-4">
          <Logo className="min-w-0" />
          <div className="flex shrink-0 items-center gap-2">
            <LoginThemeButton />
            <LanguageSwitcher glass />
          </div>
        </header>

        <div className="mt-5 shrink-0 sm:mt-8 lg:mt-10">
          <h1
            className="animate-fade-up mx-auto mt-0 max-w-[820px] text-center font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-white sm:mt-5 sm:text-[38px] xl:text-[46px]"
            style={{ animationDelay: "150ms" }}
          >
            {t.hero.title1}{" "}
            <span className="text-brand-300">{t.hero.title2}</span> davlat
            muassasasi
          </h1>
        </div>

        {/* 3D avtobus va kirish formasi yonma-yon, bir xil balandlik markazida */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 pt-4 sm:gap-4 sm:pt-8 lg:flex-row lg:gap-14 lg:pt-0">
          <div className="login-bus relative hidden h-[360px] w-full max-w-[520px] shrink-0 lg:block xl:h-[420px] xl:max-w-[600px]">
            <BusScene />
          </div>
          <div className="relative w-full max-w-[440px] shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <LoginForm />
          </div>
        </div>
      </div>

      <IntroCurtain />
    </main>
  );
}
