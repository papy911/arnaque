import {
  AlertOctagon,
  Bell,
  BookOpen,
  Bot,
  Flag,
  LayoutDashboard,
  SearchCheck,
  Shield,
  UserCircle,
} from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { Language, PageId } from '../types/scam';

interface DesktopSidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  language: Language;
  onOpenSOS: () => void;
  totalReportsCount: number;
}

export function DesktopSidebar({
  currentPage,
  onNavigate,
  language,
  onOpenSOS,
  totalReportsCount,
}: DesktopSidebarProps) {
  const t = UI_TEXT[language];

  const mainTools: { id: PageId; label: string; icon: typeof LayoutDashboard; badge?: string }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'verify', label: t.nav.verify, icon: SearchCheck },
    { id: 'assistant', label: t.nav.assistant, icon: Bot, badge: 'IA' },
    { id: 'report', label: t.nav.report, icon: Flag },
  ];

  const communityTools: { id: PageId; label: string; icon: typeof Bell }[] = [
    { id: 'alerts', label: t.nav.alerts, icon: Bell },
    { id: 'awareness', label: t.nav.awareness, icon: BookOpen },
    { id: 'profile', label: t.nav.profile, icon: UserCircle },
  ];

  return (
    <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#057d7d] lg:bg-[#069494] lg:text-white">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-white/15 px-6 py-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FCE883] text-[#0D2626] shadow-sm">
          <Shield className="h-6 w-6" />
        </div>
        <div>
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            AlerteArnaque<span className="text-[#FCE883]">.sn</span>
          </span>
          <p className="text-[11px] text-white/80">Protection citoyenne · Sénégal</p>
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-6">
        <div>
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-white/70">
            Outils principaux
          </p>
          <nav className="mt-2 space-y-1">
            {mainTools.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#069494] shadow-sm'
                      : 'text-white/90 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-[#FCE883] text-[#0D2626]' : 'bg-white/20 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-white/70">
            Communauté & Savoir
          </p>
          <nav className="mt-2 space-y-1">
            {communityTools.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-white text-[#069494] shadow-sm'
                      : 'text-white/90 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* SOS Card inside Sidebar */}
        <div className="rounded-2xl bg-[#FF8243] p-4 text-white shadow-md">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-5 w-5 shrink-0 text-[#FCE883]" />
            <span className="font-display text-sm font-bold">On essaie de vous arnaquer ?</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-white/95">
            Obtenez les bons réflexes en 10 secondes si on vous demande votre code PIN ou de
            l’argent.
          </p>
          <button
            type="button"
            onClick={onOpenSOS}
            className="mt-3 w-full rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#0D2626] transition hover:bg-[#FCE883] cursor-pointer"
          >
            Ouvrir l’aide d’urgence
          </button>
        </div>
      </div>

      {/* Bottom Live Counter */}
      <div className="border-t border-white/15 px-5 py-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-white/80">Base communautaire</span>
          <span className="rounded-full bg-[#FCE883] px-2.5 py-0.5 font-bold text-[#0D2626]">
            {totalReportsCount} alertes
          </span>
        </div>
      </div>
    </aside>
  );
}
