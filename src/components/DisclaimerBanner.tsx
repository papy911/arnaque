import { Info } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { Language } from '../types/scam';

export function DisclaimerBanner({ language }: { language: Language }) {
  return (
    <div className="border-t border-slate-200 bg-slate-100/80 py-4 px-4 text-xs text-slate-600">
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0B192C] sm:mt-0" />
        <p className="leading-relaxed">{UI_TEXT[language].disclaimer}</p>
      </div>
    </div>
  );
}
