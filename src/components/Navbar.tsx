"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarPlus,
  Clock,
  Cross,
  Globe,
  Hospital,
  MapPin,
  Menu,
  PhoneCall,
  ShieldCheck,
  X,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function Navbar() {
  const { lang, toggleLang, t } = useLanguage();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: t.navHome, icon: Hospital },
    { href: "/book", label: t.navBook, icon: CalendarPlus },
    { href: "/admin", label: t.navAdmin, icon: ShieldCheck },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/" || pathname.startsWith("/departments");
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-emerald-200 print:hidden">
      {/* Top Hospital Utility Strip */}
      <div className="bg-emerald-900 text-emerald-50 text-[11px] sm:text-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-300" />
              <span>
                {lang === "ur"
                  ? "رائیونڈ روڈ، لاہور"
                  : "Raiwind Road, Lahore"}
              </span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-300" />
              <span>
                {lang === "ur"
                  ? "او پی ڈی: پیر تا ہفتہ"
                  : "OPD Hours: Mon – Sat"}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="tel:1122"
              className="inline-flex items-center gap-1 font-semibold text-white hover:underline"
              dir="ltr"
            >
              <PhoneCall className="h-3 w-3 text-emerald-300" />
              <span>Emergency: 1122</span>
            </a>
            <span className="hidden sm:inline text-emerald-400">|</span>
            <span className="hidden sm:inline font-medium" dir="ltr">
              +92 (42) 111-865-865
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white transition group-hover:bg-emerald-800">
            <Cross className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base sm:text-lg font-bold tracking-tight text-emerald-950 leading-tight">
              <span className="sm:hidden">{t.brandNameShort}</span>
              <span className="hidden sm:inline">{t.brandName}</span>
            </div>
            <div className="text-[11px] sm:text-xs font-medium text-emerald-700">
              {t.hospitalName}
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleLang}
            className="ms-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 cursor-pointer"
            aria-label="Toggle language between English and Urdu"
          >
            <Globe className="h-4 w-4" />
            <span>{t.toggleLang}</span>
          </button>
        </nav>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{t.toggleLang}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="rounded-lg border border-emerald-200 p-2 text-emerald-800 hover:bg-emerald-50"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-emerald-100 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-slate-700 hover:bg-emerald-50"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
