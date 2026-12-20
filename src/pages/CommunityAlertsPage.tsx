import { BellRing, Calendar, CheckCircle2, MapPin, Search, Share2, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import { RiskBadge, ScamTypeBadge } from '../components/Badges';
import { SCAM_TYPE_LABELS } from '../i18n/translations';
import type { CommunityAlert, Language, ScamType } from '../types/scam';
import { getWhatsAppShareUrl, speakText } from '../utils/citizenHelpers';

interface CommunityAlertsPageProps {
  alerts: CommunityAlert[];
  language: Language;
  selectedAlert: CommunityAlert | null;
  onSelectAlert: (alert: CommunityAlert | null) => void;
}

export function CommunityAlertsPage({
  alerts,
  language,
  selectedAlert,
  onSelectAlert,
}: CommunityAlertsPageProps) {
  const [filterType, setFilterType] = useState<ScamType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredAlerts = alerts.filter((a) => {
    const matchesType = filterType === 'all' || a.type === filterType;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.zone.toLowerCase().includes(q) ||
      a.method.toLowerCase().includes(q) ||
      a.indicator.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:p-8">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Alertes communautaires</h1>
        <p className="mt-1.5 text-sm text-white/90">
          Suivez les dernières méthodes d’arnaques signalées dans les différentes régions du Sénégal.
        </p>

        {/* Filters */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher par ville (Dakar, Thiès...), méthode ou numéro..."
              className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as ScamType | 'all')}
            className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            <option value="all">Tous les types d’arnaques</option>
            {(Object.keys(SCAM_TYPE_LABELS.fr) as ScamType[]).map((t) => (
              <option key={t} value={t}>
                {SCAM_TYPE_LABELS[language][t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alerts Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredAlerts.map((alert) => (
          <article
            key={alert.id}
            onClick={() => onSelectAlert(alert)}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-400 hover:shadow-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ScamTypeBadge type={alert.type} language={language} />
              <RiskBadge level={alert.riskLevel} />
            </div>

            <h2 className="mt-3 font-display text-lg font-bold text-[#0B192C]">{alert.title}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{alert.summary}</p>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 border border-slate-200/70">
              <span className="font-semibold text-[#0B192C]">Méthode : </span>
              {alert.method}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                  {alert.zone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {alert.date}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                <BellRing className="h-3.5 w-3.5" />
                {alert.reportsCount} signalements
              </span>
            </div>
          </article>
        ))}
      </div>

      {filteredAlerts.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Aucune alerte ne correspond à votre recherche.
        </div>
      )}

      {/* Detail Modal */}
      {selectedAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => onSelectAlert(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <ScamTypeBadge type={selectedAlert.type} language={language} />
                <RiskBadge level={selectedAlert.riskLevel} />
              </div>
              <button
                type="button"
                onClick={() => onSelectAlert(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h2 className="mt-4 font-display text-2xl font-bold text-[#0B192C]">
              {selectedAlert.title}
            </h2>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
              <span>Zone : {selectedAlert.zone}</span>
              <span>Date : {selectedAlert.date}</span>
              <span className="font-semibold text-rose-600">
                {selectedAlert.reportsCount} signalements
              </span>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm border border-slate-200">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Indicateur signalé
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0B192C]">
                {selectedAlert.indicator}
              </p>
            </div>

            <div className="mt-5">
              <h3 className="text-sm font-bold text-[#0B192C]">Déroulement de l’arnaque</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {selectedAlert.details}
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <h3 className="text-sm font-bold text-emerald-950">Comment s’en protéger ?</h3>
              <ul className="mt-2 space-y-2 text-sm text-emerald-900">
                {selectedAlert.preventionTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={getWhatsAppShareUrl(
                  `🚨 AlerteArnaque.sn (${selectedAlert.zone}) : ${selectedAlert.title}. ${selectedAlert.summary} Indicateur : ${selectedAlert.indicator}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF8243] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
              >
                <Share2 className="h-4 w-4" />
                <span>Partager l’alerte sur WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    `${selectedAlert.title}. ${selectedAlert.summary}. ${selectedAlert.details}`,
                    language
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="h-4 w-4 text-[#0B192C]" />
                <span>Écouter l’alerte</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
