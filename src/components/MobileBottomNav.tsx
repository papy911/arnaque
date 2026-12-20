import { Bell, Bot, Flag, LayoutDashboard, SearchCheck } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { Language, PageId } from '../types/scam';

interface MobileBottomNavProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  language: Language;
}

export function MobileBottomNav({ currentPage, onNavigate, language }: MobileBottomNavProps) {
  const t = UI_TEXT[language];

  return (
    <nav
      aria-label="Navigation mobile"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md px-2 pb-2 pt-1.5 shadow-[0_-4px_20px_rgba(6,148,148,0.1)] lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
            currentPage === 'dashboard' ? 'text-[#069494] font-bold' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="mt-0.5 truncate">{language === 'fr' ? 'Accueil' : 'Kër'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('verify')}
          className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
            currentPage === 'verify' ? 'text-[#069494] font-bold' : 'text-slate-500'
          }`}
        >
          <SearchCheck className="h-5 w-5" />
          <span className="mt-0.5 truncate">{t.nav.verify}</span>
        </button>

        {/* Central Prominent Report Button */}
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="flex flex-col items-center justify-center -mt-4 cursor-pointer"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg transition-transform active:scale-95 ${
              currentPage === 'report'
                ? 'bg-[#069494] text-[#FCE883] ring-4 ring-[#069494]/25'
                : 'bg-[#FF8243] text-white'
            }`}
          >
            <Flag className="h-5 w-5" />
          </span>
          <span className="mt-1 text-[11px] font-bold text-[#0D2626]">{t.nav.report}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
            currentPage === 'assistant' ? 'text-[#069494] font-bold' : 'text-slate-500'
          }`}
        >
          <Bot className="h-5 w-5" />
          <span className="mt-0.5 truncate">IA</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
            currentPage === 'alerts' ? 'text-[#069494] font-bold' : 'text-slate-500'
          }`}
        >
          <Bell className="h-5 w-5" />
          <span className="mt-0.5 truncate">{t.nav.alerts}</span>
        </button>
      </div>
    </nav>
  );
}
