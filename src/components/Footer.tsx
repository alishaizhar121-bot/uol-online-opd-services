"use client";

import React from "react";
import { PhoneCall, ShieldAlert } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-auto border-t border-emerald-200 bg-white py-6 print:hidden">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-600">
        <div>
          <p className="font-bold text-emerald-950">{t.footerText}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span>{t.footerEmergency}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="tel:1122"
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700 border border-red-200 hover:bg-red-100"
            dir="ltr"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>Emergency: 1122</span>
          </a>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <PhoneCall className="h-3.5 w-3.5 text-emerald-700" />
            <span dir="ltr">+92 (42) 111-865-865</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
