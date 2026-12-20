import {
  AlertOctagon,
  Bell,
  BookOpen,
  Bot,
  Flag,
  LayoutDashboard,
  Menu,
  Search,
  SearchCheck,
  Shield,
  UserCircle,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { UI_TEXT } from '../i18n/translations';
import type { Language, PageId } from '../types/scam';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  language: Language;
  onToggleLanguage: () => void;
  isAuthenticated: boolean;
  userName?: string;
  onOpenSOS: () => void;
  onQuickVerify: (query: string) => void;
}

export function Navbar({
  currentPage,
  onNavigate,
  language,
  onToggleLanguage,
  isAuthenticated,
  userName,
  onOpenSOS,
  onQuickVerify,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topSearch, setTopSearch] = useState('');
  const t = UI_TEXT[language];

  const pageTitles: Record<PageId, string> = {
    dashboard: t.nav.dashboard,
    verify: t.nav.verify,
    assistant: t.nav.assistant,
    report: t.nav.report,
    alerts: t.nav.alerts,
    awareness: t.nav.awareness,
    profile: t.nav.profile,
  };

  const navItems: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'verify', label: t.nav.verify, icon: SearchCheck },
    { id: 'assistant', label: t.nav.assistant, icon: Bot },
    { id: 'alerts', label: t.nav.alerts, icon: Bell },
    { id: 'awareness', label: t.nav.awareness, icon: BookOpen },
  ];

  const handleNav = (id: PageId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const handleTopSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (topSearch.trim()) {
      onQuickVerify(topSearch.trim());
      setTopSearch('');
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md text-[#0D2626] shadow-2xs">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Mobile Brand / Desktop Page Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left lg:hidden"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#069494] text-[#FCE883]">
              <Shield className="h-5 w-5" />
            </div>
            <span className="font-display text-base font-extrabold tracking-tight text-[#0D2626]">
              AlerteArnaque<span className="text-[#069494]">.sn</span>
            </span>
          </button>

          <div className="hidden lg:block">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#069494]">
              AlerteArnaque.sn · Sénégal
            </p>
            <h2 className="font-display text-lg font-bold text-[#0D2626]">
              {pageTitles[currentPage]}
            </h2>
          </div>
        </div>

        {/* Desktop Global Quick Search */}
        <form
          onSubmit={handleTopSearch}
          className="hidden flex-1 max-w-md items-center lg:flex"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={topSearch}
              onChange={(e) => setTopSearch(e.target.value)}
              placeholder="Vérifier un +221, un lien ou un compte..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-24 text-sm text-[#0D2626] placeholder:text-slate-400 focus:border-[#069494] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-[#069494] px-3 py-1 text-xs font-semibold text-white hover:bg-[#057d7d] cursor-pointer"
            >
              Vérifier
            </button>
          </div>
        </form>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* SOS Urgence */}
          <button
            type="button"
            onClick={onOpenSOS}
            className="flex items-center gap-1.5 rounded-xl bg-[#FF8243] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-90 cursor-pointer"
            title="Aide d'urgence arnaque"
          >
            <AlertOctagon className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Urgence</span>
          </button>

          {/* Language Switch FR / WO */}
          <button
            type="button"
            onClick={onToggleLanguage}
            title="Changer de langue (Français / Wolof)"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-[#0D2626] transition hover:border-[#069494] cursor-pointer"
          >
            <span className={language === 'fr' ? 'text-[#069494]' : 'text-slate-400'}>FR</span>
            <span className="text-slate-300">/</span>
            <span className={language === 'wo' ? 'text-[#069494]' : 'text-slate-400'}>WO</span>
          </button>

          {/* Desktop Report CTA */}
          <button
            type="button"
            onClick={() => handleNav('report')}
            className="hidden items-center gap-1.5 rounded-xl bg-[#069494] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#057d7d] sm:flex cursor-pointer"
          >
            <Flag className="h-4 w-4" />
            <span>{t.nav.report}</span>
          </button>

          {/* Desktop Profile */}
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0D2626] transition hover:border-[#069494] sm:flex cursor-pointer"
          >
            <UserCircle className="h-4 w-4 text-[#069494]" />
            <span className="max-w-[90px] truncate">
              {isAuthenticated && userName ? userName.split(' ')[0] : t.nav.profile}
            </span>
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-xl p-2 text-[#0D2626] hover:bg-slate-100 lg:hidden"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {[
              ...navItems,
              { id: 'report' as PageId, label: t.nav.report, icon: Flag },
              { id: 'profile' as PageId, label: t.nav.profile, icon: UserCircle },
            ].map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#069494] text-white'
                      : 'bg-slate-50 text-[#0D2626] hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
