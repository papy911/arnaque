import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Share2,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { RiskBadge } from '../components/Badges';
import { AI_SAMPLE_MESSAGES } from '../data/mockData';
import { analyzeMessageWithAI } from '../services/aiAnalyzer';
import type { AIAnalysisResult, Language } from '../types/scam';
import { getWhatsAppShareUrl, speakText } from '../utils/citizenHelpers';

interface AIAssistantPageProps {
  language: Language;
}

export function AIAssistantPage({ language }: AIAssistantPageProps) {
  const [messageText, setMessageText] = useState('');
  const [channel, setChannel] = useState<'SMS' | 'WhatsApp' | 'Réseaux sociaux'>('WhatsApp');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);

  const runAnalysis = async (textToAnalyze: string) => {
    const trimmed = textToAnalyze.trim();
    if (!trimmed) return;
    setIsAnalyzing(true);
    try {
      const res = await analyzeMessageWithAI(trimmed, language);
      setAnalysis(res);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAnalysis(messageText);
  };

  const handleSampleClick = (sample: (typeof AI_SAMPLE_MESSAGES)[number]) => {
    setMessageText(sample.text);
    setChannel(sample.channel === 'SMS' ? 'SMS' : 'WhatsApp');
    runAnalysis(sample.text);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      {/* Header */}
      <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FCE883] px-3 py-1 text-xs font-bold text-[#0D2626]">
          <Bot className="h-3.5 w-3.5 text-[#069494]" />
          <span>Assistant Intelligent Anti-Arnaque (IA)</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          Analysez un SMS ou message WhatsApp suspect
        </h1>
        <p className="mt-1.5 text-sm text-white/90">
          Collez le message reçu. Notre IA repère les demandes de code secret, liens douteux,
          fausses promesses de gains et usurpations d’identité.
        </p>
      </div>

      {/* Input Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Tester avec un exemple sénégalais :
          </span>
          <div className="flex flex-wrap gap-2">
            {AI_SAMPLE_MESSAGES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSampleClick(sample)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Canal de réception :</span>
            {(['WhatsApp', 'SMS', 'Réseaux sociaux'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  channel === c
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="relative">
            <MessageSquareText className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
            <textarea
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Collez ici le texte complet du SMS ou du message WhatsApp suspect..."
              className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Simulation locale d’analyse IA — prête pour intégration API LLM.
            </p>
            <button
              type="submit"
              disabled={isAnalyzing || !messageText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF8243] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyse en cours...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyser le message</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Analysis Result */}
      {analysis && !isAnalyzing && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-up">
          {/* Score Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                  analysis.riskLevel === 'high'
                    ? 'bg-rose-100 text-rose-700'
                    : analysis.riskLevel === 'moderate'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {analysis.riskLevel === 'high' ? (
                  <ShieldAlert className="h-6 w-6" />
                ) : analysis.riskLevel === 'moderate' ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-[#0B192C]">
                    {analysis.verdictTitle}
                  </h2>
                  <RiskBadge level={analysis.riskLevel} />
                </div>
                <p className="mt-1 text-sm text-slate-600">{analysis.summary}</p>
              </div>
            </div>

            <div className="shrink-0 rounded-2xl bg-slate-50 px-4 py-3 text-center border border-slate-200">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Score indicatif
              </p>
              <p
                className={`font-display text-2xl font-extrabold ${
                  analysis.riskLevel === 'high'
                    ? 'text-rose-600'
                    : analysis.riskLevel === 'moderate'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {analysis.riskScore}%
              </p>
            </div>
          </div>

          {/* Risk Meter */}
          <div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  analysis.riskLevel === 'high'
                    ? 'bg-rose-500'
                    : analysis.riskLevel === 'moderate'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${analysis.riskScore}%` }}
              />
            </div>
          </div>

          {/* Detected Signals */}
          <div>
            <h3 className="text-sm font-bold text-[#0B192C]">
              Éléments suspects détectés ({analysis.signals.length})
            </h3>
            {analysis.signals.length === 0 ? (
              <p className="mt-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 border border-slate-200">
                Aucun motif d’escroquerie connu n’a été repéré dans ce texte. Restez toutefois
                prudent si l’interlocuteur vous demande de l’argent.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {analysis.signals.map((sig) => (
                  <div
                    key={sig.id}
                    className={`rounded-xl border p-4 ${
                      sig.severity === 'high'
                        ? 'border-rose-200 bg-rose-50/60'
                        : 'border-amber-200 bg-amber-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0B192C]">{sig.label}</span>
                      {sig.matchedSnippet && (
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700 border border-slate-200">
                          « {sig.matchedSnippet} »
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {sig.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recommendations */}
          <div className="rounded-xl bg-[#069494] p-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#FCE883]">
                Que faire maintenant ? (Recommandations)
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speakText(`${analysis.verdictTitle}. ${analysis.summary}`, language)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Écouter</span>
                </button>
                <a
                  href={getWhatsAppShareUrl(
                    `⚠️ Analyse AlerteArnaque.sn (${analysis.riskScore}% de risque) : ${analysis.verdictTitle}. ${analysis.summary}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#06101E] hover:bg-emerald-400"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Partager</span>
                </a>
              </div>
            </div>
            <ul className="mt-2.5 space-y-2 text-sm text-slate-200">
              {analysis.recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
