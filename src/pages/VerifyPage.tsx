import {
  AlertTriangle,
  Info,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { RiskBadge, ScamTypeBadge } from '../components/Badges';
import { verifyIdentifier } from '../services/scamDatabase';
import type { Language, PageId, ScamReport, VerificationResult } from '../types/scam';
import { getWhatsAppShareUrl, speakText } from '../utils/citizenHelpers';

interface VerifyPageProps {
  reports: ScamReport[];
  language: Language;
  initialQuery?: string;
  onNavigate: (page: PageId) => void;
  onConfirmIdentifier: (query: string) => void;
  onReportIdentifier: (query: string) => void;
}

const QUICK_EXAMPLES = [
  { label: '+221 77 458 92 10 (Signalé)', value: '+221 77 458 92 10' },
  { label: 'wave-sn-bonus.com (Phishing)', value: 'wave-sn-bonus.com' },
  { label: 'orange-promo-cadeau.xyz (Suspect)', value: 'orange-promo-cadeau.xyz' },
  { label: '+221 77 000 11 22 (Inconnu)', value: '+221 77 000 11 22' },
];

export function VerifyPage({
  reports,
  language,
  initialQuery = '',
  onNavigate,
  onConfirmIdentifier,
  onReportIdentifier,
}: VerifyPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [confirmedNow, setConfirmedNow] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(() =>
    initialQuery ? verifyIdentifier(initialQuery, reports) : null
  );

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setResult(verifyIdentifier(initialQuery, reports));
    }
  }, [initialQuery, reports]);

  const handleVerify = (valueToCheck: string) => {
    const trimmed = valueToCheck.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setConfirmedNow(false);
    setResult(verifyIdentifier(trimmed, reports));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleVerify(query);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:p-8">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          Vérifier un numéro, un lien ou un compte
        </h1>
        <p className="mt-1.5 text-sm text-white/90">
          Consultez les signalements enregistrés par la communauté avant d’envoyer de l’argent ou de
          cliquer.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: +221 77 458 92 10, wave-sn-bonus.com, @compte..."
              className="w-full rounded-xl bg-white py-3.5 pl-11 pr-4 text-sm text-[#0D2626] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FCE883]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#FF8243] px-6 py-3.5 text-sm font-bold text-white transition hover:opacity-95 cursor-pointer"
          >
            Vérifier
          </button>
        </form>

        {/* Demo Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Exemples rapides :</span>
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex.value}
              type="button"
              onClick={() => handleVerify(ex.value)}
              className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs text-slate-200 transition hover:bg-white/15 cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* Result Card */}
      {result && (
        <div
          className={`rounded-2xl border p-6 shadow-sm transition-all ${
            result.riskLevel === 'high'
              ? 'border-[#FF8243] bg-[#FF8243]/10'
              : result.riskLevel === 'moderate'
                ? 'border-[#e5cb47] bg-[#FCE883]/25'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {result.riskLevel === 'high' ? (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <ShieldAlert className="h-6 w-6" />
                </div>
              ) : result.riskLevel === 'moderate' ? (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-6 w-6" />
                </div>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <ShieldCheck className="h-6 w-6 text-emerald-600" />
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-slate-500">Résultat pour</p>
                <p className="font-display text-lg font-bold text-[#0B192C]">{result.query}</p>
              </div>
            </div>

            <RiskBadge level={result.riskLevel} />
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-800">{result.summary}</p>

          {result.matchedTypes.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {result.matchedTypes.map((t) => (
                <ScamTypeBadge key={t} type={t} language={language} />
              ))}
            </div>
          )}

          {result.details.length > 0 && (
            <div className="mt-5 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Détails des signalements associés
              </h3>
              {result.details.map((detail, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/80 bg-white/90 p-3 text-sm text-slate-700"
                >
                  {detail}
                </div>
              ))}
            </div>
          )}

          {/* Mandatory Non-Safety-Proof Disclaimer */}
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-300/80 bg-white/80 p-3.5 text-xs text-slate-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0B192C]" />
            <p className="leading-relaxed">{result.disclaimer}</p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            {result.reportCount > 0 && (
              <button
                type="button"
                disabled={confirmedNow}
                onClick={() => {
                  onConfirmIdentifier(result.query);
                  setConfirmedNow(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>
                  {confirmedNow ? 'Confirmation ajoutée (+1)' : 'Moi aussi, il m’a contacté (+1)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onReportIdentifier(result.query)}
              className="rounded-xl bg-[#069494] px-4 py-2 text-xs font-bold text-white hover:bg-[#057d7d] cursor-pointer"
            >
              Signaler cet identifiant
            </button>

            <a
              href={getWhatsAppShareUrl(
                `⚠️ AlerteArnaque.sn : Méfiez-vous de "${result.query}". ${result.summary}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF8243] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Alerter sur WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => speakText(result.summary, language)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#0B192C]" />
              <span>Écouter</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              Analyser un message (IA)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
