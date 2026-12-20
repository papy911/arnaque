import {
  AlertCircle,
  AlertOctagon,
  ArrowRight,
  BellRing,
  Bot,
  CheckCircle2,
  Flag,
  Link2,
  Lock,
  MapPin,
  Phone,
  Search,
  SearchCheck,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { RiskBadge, ScamTypeBadge } from '../components/Badges';
import { SCAM_TYPE_LABELS, UI_TEXT } from '../i18n/translations';
import type { CommunityAlert, Language, PageId, ScamReport, ScamType } from '../types/scam';

interface HomeDashboardPageProps {
  reports: ScamReport[];
  alerts: CommunityAlert[];
  language: Language;
  onNavigate: (page: PageId) => void;
  onQuickVerify: (query: string) => void;
  onSelectAlert: (alert: CommunityAlert) => void;
  onOpenSOS: () => void;
}

export function HomeDashboardPage({
  reports,
  alerts,
  language,
  onNavigate,
  onQuickVerify,
  onSelectAlert,
  onOpenSOS,
}: HomeDashboardPageProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const t = UI_TEXT[language];

  const totalConfirmations = reports.reduce((acc, r) => acc + r.confirmations, 0);
  const uniqueNumbers = new Set(reports.filter((r) => r.phone).map((r) => r.phone)).size;
  const uniqueLinks = new Set(
    reports.filter((r) => r.linkOrAccount).map((r) => r.linkOrAccount)
  ).size;

  // Compute breakdown by scam type
  const typeCounts = reports.reduce<Record<ScamType, number>>(
    (acc, r) => {
      acc[r.type] = (acc[r.type] || 0) + 1;
      return acc;
    },
    {
      mobile_money: 0,
      phishing: 0,
      fake_job: 0,
      fake_sale: 0,
      fake_account: 0,
      phone_sms: 0,
    }
  );

  const sortedTypes = (Object.entries(typeCounts) as [ScamType, number][]).sort(
    (a, b) => b[1] - a[1]
  );

  // Compute breakdown by Senegal zone
  const zoneCounts = reports.reduce<Record<string, number>>((acc, r) => {
    const city = r.zone.split(' - ')[0];
    acc[city] = (acc[city] || 0) + r.confirmations;
    return acc;
  }, {});
  const topZones = Object.entries(zoneCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      onQuickVerify(quickQuery.trim());
    } else {
      onNavigate('verify');
    }
  };

  return (
    <div className="space-y-7 animate-fade-up">
      {/* Hero Section in Tropical Teal */}
      <section className="relative overflow-hidden rounded-3xl bg-[#069494] px-6 py-9 text-white shadow-lg sm:px-10 sm:py-12">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#FCE883]/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 right-1/4 h-64 w-64 rounded-full bg-[#FF8243]/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FCE883] px-3.5 py-1 text-xs font-bold text-[#0D2626]">
              <ShieldCheck className="h-4 w-4 text-[#069494]" />
              <span>{t.heroBadge}</span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {t.heroTitle}
            </h1>

            <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/90">
              {t.heroSubtitle}
            </p>

            {/* Quick Verify Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-6 flex flex-col gap-2.5 rounded-2xl bg-white/15 p-2 backdrop-blur-xs border border-white/25 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t.quickCheckPlaceholder}
                  className="w-full rounded-xl bg-white px-11 py-3.5 text-sm text-[#0D2626] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FCE883]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF8243] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 cursor-pointer"
              >
                <span>{t.quickCheckBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#069494] transition hover:bg-[#FCE883] hover:text-[#0D2626] cursor-pointer"
              >
                <Flag className="h-4 w-4 text-[#FF8243]" />
                <span>{t.reportBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 cursor-pointer"
              >
                <Bot className="h-4 w-4 text-[#FCE883]" />
                <span>{t.aiBtn}</span>
              </button>
            </div>
          </div>

          {/* Desktop Quick Highlight Card */}
          <div className="hidden xl:col-span-4 xl:block">
            <div className="rounded-2xl bg-white/15 p-5 backdrop-blur-sm border border-white/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FCE883]">
                  Réflexe Sénégal
                </span>
                <span className="rounded-full bg-[#FFC0CB] px-2.5 py-0.5 text-[11px] font-bold text-[#0D2626]">
                  Wave & OM
                </span>
              </div>
              <p className="text-sm font-semibold leading-relaxed text-white">
                {t.wolofTipBody}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                <div className="rounded-xl bg-white/15 p-2.5">
                  <p className="font-display text-xl font-extrabold text-[#FCE883]">
                    {totalConfirmations}
                  </p>
                  <p className="text-[11px] text-white/85">Signalements</p>
                </div>
                <div className="rounded-xl bg-white/15 p-2.5">
                  <p className="font-display text-xl font-extrabold text-[#FFC0CB]">
                    {uniqueNumbers}
                  </p>
                  <p className="text-[11px] text-white/85">Numéros +221</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ultra-Visual Quick Actions */}
      <section aria-label="Actions rapides">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0D2626]">
            {language === 'fr' ? 'Que voulez-vous faire ?' : 'Lan nga bëgg def ?'}
          </h2>
          <span className="text-xs font-medium text-slate-500">Accès direct en 1 clic</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('verify')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-[#069494] hover:shadow-md cursor-pointer sm:p-5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#069494]/12 text-[#069494] transition-transform group-hover:scale-105">
              <SearchCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-sm font-bold text-[#0D2626] sm:text-base">
              Vérifier un numéro
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Savoir s’il a déjà été signalé avant de payer
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-[#069494] hover:shadow-md cursor-pointer sm:p-5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE883]/70 text-[#0D2626] transition-transform group-hover:scale-105">
              <Bot className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-sm font-bold text-[#0D2626] sm:text-base">
              Analyser un message
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Coller un SMS ou WhatsApp pour détecter le piège
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-[#FF8243] hover:shadow-md cursor-pointer sm:p-5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF8243]/20 text-[#c94e12] transition-transform group-hover:scale-105">
              <Flag className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-sm font-bold text-[#0D2626] sm:text-base">
              Signaler une arnaque
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Alerter la communauté en 30 secondes
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenSOS}
            className="group flex flex-col items-start rounded-2xl border border-[#FFC0CB] bg-[#FFC0CB]/25 p-4 text-left shadow-xs transition hover:border-[#FF8243] hover:shadow-md cursor-pointer sm:p-5"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF8243] text-white transition-transform group-hover:scale-105">
              <AlertOctagon className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-display text-sm font-bold text-[#0D2626] sm:text-base">
              Urgence : on m’arnaque !
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Aide immédiate si on vous demande un code
            </p>
          </button>
        </div>
      </section>

      {/* Dashboard KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.stats.totalReports}
            </span>
            <div className="rounded-xl bg-[#069494]/10 p-2 text-[#069494]">
              <AlertCircle className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-[#0D2626]">
            {totalConfirmations}
          </p>
          <p className="mt-1 text-xs font-medium text-[#069494]">
            {reports.length} dossiers actifs vérifiés
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.stats.suspectNumbers}
            </span>
            <div className="rounded-xl bg-[#FF8243]/15 p-2 text-[#d95818]">
              <Phone className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-[#0D2626]">{uniqueNumbers}</p>
          <p className="mt-1 text-xs text-slate-500">Numéros +221 signalés récemment</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.stats.fraudLinks}
            </span>
            <div className="rounded-xl bg-[#FCE883]/60 p-2 text-[#735c00]">
              <Link2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-[#0D2626]">{uniqueLinks}</p>
          <p className="mt-1 text-xs text-slate-500">Sites phishing & faux comptes</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t.stats.communityProtected}
            </span>
            <div className="rounded-xl bg-[#FFC0CB]/45 p-2 text-[#8a2238]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-[#0D2626]">1 420+</p>
          <p className="mt-1 text-xs font-medium text-[#069494]">Vérifications ce mois (démo)</p>
        </div>
      </section>

      {/* Complete 3-Column PC Workspace Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Column 1: Scam Types + Senegal Zones */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D2626]">
                  Types d’arnaques
                </h2>
                <p className="text-xs text-slate-500">Répartition des signalements</p>
              </div>
              <TrendingUp className="h-5 w-5 text-[#069494]" />
            </div>

            <div className="mt-5 space-y-3.5">
              {sortedTypes.map(([type, count], idx) => {
                const pct = reports.length > 0 ? Math.round((count / reports.length) * 100) : 0;
                const barColors = [
                  'bg-[#069494]',
                  'bg-[#FF8243]',
                  'bg-[#FCE883]',
                  'bg-[#FFC0CB]',
                  'bg-teal-700',
                  'bg-slate-400',
                ];
                return (
                  <div key={type} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-700">
                        {SCAM_TYPE_LABELS[language][type]}
                      </span>
                      <span className="font-bold text-[#0D2626]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Regional Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D2626]">
                  Zones les plus signalées
                </h2>
                <p className="text-xs text-slate-500">Cumul des alertes par localité</p>
              </div>
              <MapPin className="h-5 w-5 text-[#FF8243]" />
            </div>
            <div className="mt-4 space-y-2.5">
              {topZones.map(([zoneName, count]) => (
                <div
                  key={zoneName}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm border border-slate-100"
                >
                  <span className="font-semibold text-[#0D2626]">{zoneName}</span>
                  <span className="rounded-full bg-[#069494]/12 px-2.5 py-0.5 text-xs font-bold text-[#069494]">
                    {count} alertes
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Column 2: Recent Community Alerts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D2626]">
                Alertes récentes
              </h2>
              <p className="text-xs text-slate-500">Tendances actives au Sénégal</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#069494] hover:underline cursor-pointer"
            >
              <span>Tout voir</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {alerts.slice(0, 3).map((alert) => (
              <div
                key={alert.id}
                onClick={() => onSelectAlert(alert)}
                className="group cursor-pointer rounded-xl border border-slate-200/90 p-4 transition hover:border-[#069494] hover:bg-[#069494]/[0.03]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ScamTypeBadge type={alert.type} language={language} />
                  <RiskBadge level={alert.riskLevel} />
                </div>
                <h3 className="mt-2.5 font-display text-sm font-bold text-[#0D2626] group-hover:text-[#069494]">
                  {alert.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">{alert.summary}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#d95818]">
                    <BellRing className="h-3 w-3" />
                    {alert.reportsCount} signalements
                  </span>
                  <span>{alert.zone}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Live Citizen Reports Feed (Desktop Full View) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-12 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D2626]">
                Derniers signalements
              </h2>
              <p className="text-xs text-slate-500">Contributions citoyennes récentes</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="rounded-lg bg-[#FF8243]/15 px-2.5 py-1 text-xs font-bold text-[#b84610] hover:bg-[#FF8243]/25 cursor-pointer"
            >
              + Ajouter
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {reports.slice(0, 4).map((rep) => (
              <div
                key={rep.id}
                onClick={() => onQuickVerify(rep.phone || rep.linkOrAccount || '')}
                className="cursor-pointer rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-[#069494]/40 hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0D2626] truncate">
                    {rep.phone || rep.linkOrAccount}
                  </span>
                  <span className="shrink-0 rounded-full bg-[#FCE883]/70 px-2 py-0.5 text-[10px] font-bold text-[#665100]">
                    {rep.confirmations}x
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">{rep.description}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{rep.zone}</span>
                  <span className="text-[#069494] font-semibold">Vérifier →</span>
                </div>
              </div>
            ))}
          </div>

          {/* Wolof Tip Box on Mobile/Tablet */}
          <div className="mt-5 rounded-xl border border-[#FCE883] bg-[#FCE883]/35 p-4 xl:hidden">
            <p className="text-xs font-bold uppercase tracking-wide text-[#0D2626]">
              {t.wolofTipTitle}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#0D2626]">{t.wolofTipBody}</p>
          </div>
        </div>
      </section>

      {/* Prevention Tips Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0D2626]">
              3 réflexes essentiels pour éviter les arnaques
            </h2>
            <p className="text-sm text-slate-500">
              Des règles simples à partager avec vos parents et vos proches.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('awareness')}
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#069494] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#057d7d] cursor-pointer"
          >
            <span>Espace sensibilisation</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-[#069494]/[0.06] p-4 border border-[#069494]/20">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#069494] text-white">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-semibold text-[#0D2626]">
              Code PIN & OTP strictement secrets
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Aucun agent Wave ou Orange Money ne vous demandera votre code secret par téléphone ou
              SMS.
            </p>
          </div>

          <div className="rounded-xl bg-[#FCE883]/25 p-4 border border-[#FCE883]">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FCE883] text-[#0D2626]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-semibold text-[#0D2626]">
              Vérifiez toujours votre solde réel
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Si quelqu’un dit vous avoir envoyé de l’argent par erreur, vérifiez dans l’appli
              officielle avant de répondre.
            </p>
          </div>

          <div className="rounded-xl bg-[#FFC0CB]/25 p-4 border border-[#FFC0CB]">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF8243] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-3 font-semibold text-[#0D2626]">
              Zéro frais d’avance pour un emploi
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Méfiez-vous des offres d’emploi ou bourses qui exigent un transfert Wave pour « frais
              de dossier ».
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
