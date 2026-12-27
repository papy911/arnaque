import {
  FileDown,
  Filter,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { prepareInput, evaluateLocalRules, buildFinalVerdict } from '../engine/detectionEngine';
import type { CommunityReport, DetectionVerdict, HistoryEntry, VerdictLevel } from '../types/vigie';

interface DesktopDashboardProps {
  isDark: boolean;
  realHistory: HistoryEntry[];
  communityReports: CommunityReport[];
  demoEnabled: boolean;
  onToggleDemo: () => void;
  selectedVerdict: DetectionVerdict | null;
  onSelectVerdict: (v: DetectionVerdict) => void;
  onDropFile: (file: File) => void;
  onPasteAnalyze: (text: string) => void;
}

function buildDemoHistoryEntries(): HistoryEntry[] {
  const samples: Array<{ daysAgo: number; text: string; source: HistoryEntry['source'] }> = [
    {
      daysAgo: 1,
      text: 'Service client Wave : donnez votre code secret à 4 chiffres pour débloquer votre compte.',
      source: 'text',
    },
    {
      daysAgo: 3,
      text: "Je t'ai envoyé 45 000 FCFA par erreur sur Orange Money, renvoie-moi vite l'argent.",
      source: 'voice',
    },
    {
      daysAgo: 6,
      text: 'Vous avez reçu 20 000 FCFA de Moussa Diop. Solde mis à jour dans Wave.',
      source: 'text',
    },
    {
      daysAgo: 9,
      text: 'Recrutement Port de Dakar sans entretien : envoyez 15 000 FCFA de frais de dossier par Wave.',
      source: 'image',
    },
    {
      daysAgo: 13,
      text: 'Pour annuler le retrait, composez *144*4*770000000*25000# immédiatement.',
      source: 'voice',
    },
    {
      daysAgo: 18,
      text: 'Match gratuit en direct : téléchargez cine-sport.apk sur http://match-sn.xyz/app.apk',
      source: 'qr',
    },
    {
      daysAgo: 23,
      text: 'Rappel Orange Money : ne partagez jamais votre code secret ni votre code OTP.',
      source: 'text',
    },
    {
      daysAgo: 27,
      text: "C'est ton frère, mon nouveau numéro. Envoie 30 000 FCFA urgent et n'en parle à personne.",
      source: 'voice_note',
    },
  ];

  return samples.map((s, i) => {
    const prep = prepareInput(s.text);
    const loc = evaluateLocalRules(prep);
    const v = buildFinalVerdict(
      prep,
      loc,
      {
        score_ia: loc.scoreRegles > 25 ? Math.max(65, loc.plancher) : 5,
        type_arnaque: loc.scoreRegles > 25 ? loc.typeArnaqueProbable : 'Aucune',
        signaux: loc.signaux,
        demande_detectee: loc.demandeDetectee,
        informations_manquantes: [],
        explication_simple:
          loc.scoreRegles > 25
            ? 'Exemple de démonstration : arnaque typique détectée.'
            : 'Exemple de démonstration : message normal sans demande suspecte.',
        actions: [],
        a_ne_pas_faire: [],
      },
      'gemini'
    );
    v.createdAt = new Date(Date.now() - s.daysAgo * 86_400_000).toISOString();
    return {
      id: `demo-h-${i}`,
      verdict: v,
      source: s.source,
      isDemo: true,
    };
  });
}

export function DesktopDashboard({
  isDark,
  realHistory,
  communityReports,
  demoEnabled,
  onToggleDemo,
  selectedVerdict,
  onSelectVerdict,
  onDropFile,
  onPasteAnalyze,
}: DesktopDashboardProps) {
  const [filterLevel, setFilterLevel] = useState<'all' | VerdictLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [quickText, setQuickText] = useState('');

  const demoEntries = useMemo(() => buildDemoHistoryEntries(), []);

  const combinedEntries = useMemo(() => {
    const list = demoEnabled ? [...realHistory, ...demoEntries] : [...realHistory];
    return list.sort(
      (a, b) => new Date(b.verdict.createdAt).getTime() - new Date(a.verdict.createdAt).getTime()
    );
  }, [realHistory, demoEntries, demoEnabled]);

  const totalAnalyses = combinedEntries.length;
  const dangersAvoided = combinedEntries.filter((e) => e.verdict.level === 'danger').length;
  const activeCommunityReports = communityReports.filter((r) => demoEnabled || !r.isDemo).length;

  // 30-day daily counts for SVG trend curve
  const dailySeries = useMemo(() => {
    const days = 30;
    const counts = new Array<number>(days).fill(0);
    const now = Date.now();
    for (const item of combinedEntries) {
      const diffDays = Math.floor((now - new Date(item.verdict.createdAt).getTime()) / 86_400_000);
      if (diffDays >= 0 && diffDays < days) {
        counts[days - 1 - diffDays] += 1;
      }
    }
    return counts;
  }, [combinedEntries]);

  const maxDay = Math.max(2, ...dailySeries);
  const chartWidth = 540;
  const chartHeight = 120;
  const polylinePoints = dailySeries
    .map((val, idx) => {
      const x = (idx / (dailySeries.length - 1)) * chartWidth;
      const y = chartHeight - 14 - (val / maxDay) * (chartHeight - 28);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  // Scam types breakdown
  const typeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of combinedEntries) {
      if (e.verdict.level === 'safe') continue;
      const key = e.verdict.typeArnaque || 'Autre';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [combinedEntries]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedEntries.filter((e) => {
      if (filterLevel !== 'all' && e.verdict.level !== filterLevel) return false;
      if (!q) return true;
      return (
        e.verdict.prepared.originalText.toLowerCase().includes(q) ||
        e.verdict.typeArnaque.toLowerCase().includes(q) ||
        e.verdict.levelLabel.toLowerCase().includes(q)
      );
    });
  }, [combinedEntries, filterLevel, searchQuery]);

  const cardClass = isDark
    ? 'border-slate-800 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900 shadow-xs';

  return (
    <div className="print-area space-y-5">
      {/* Top Toolbar: Demo Toggle & PDF Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Tableau de bord Vigie</h1>
          <p className="text-base opacity-75">
            Suivi local des vérifications, types d’arnaques et preuves
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDemo}
            className={`min-h-[44px] rounded-xl border px-3.5 text-base font-bold cursor-pointer ${
              demoEnabled
                ? 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                : cardClass
            }`}
          >
            {demoEnabled ? 'Données « Démo » affichées' : 'Afficher exemples « Démo »'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-base font-bold text-white hover:bg-blue-700 cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            <span>Exporter PDF</span>
          </button>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className={`rounded-2xl border p-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <span className="text-base font-bold opacity-75">Analyses</span>
            <ShieldCheck className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{totalAnalyses}</p>
          <p className="mt-0.5 text-base opacity-70">
            {realHistory.length} réelle(s){demoEnabled ? ` + ${demoEntries.length} Démo` : ''}
          </p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <span className="text-base font-bold opacity-75">Dangers évités</span>
            <ShieldAlert className="h-5 w-5 text-red-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-red-600">{dangersAvoided}</p>
          <p className="mt-0.5 text-base opacity-70">Alertes bloquées avant paiement/code</p>
        </div>

        <div className={`rounded-2xl border p-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <span className="text-base font-bold opacity-75">Signalements</span>
            <TrendingUp className="h-5 w-5 text-orange-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{activeCommunityReports}</p>
          <p className="mt-0.5 text-base opacity-70">Campagnes anonymisées suivies</p>
        </div>
      </div>

      {/* Drag & Drop Zone + Instant Paste Analyzer */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const f = e.dataTransfer.files?.[0];
          if (f) onDropFile(f);
        }}
        className={`no-print rounded-2xl border-2 border-dashed p-5 transition ${
          dragActive
            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
            : isDark
              ? 'border-slate-700 bg-slate-900/60'
              : 'border-slate-300 bg-white'
        }`}
      >
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="flex items-center gap-3 xl:w-5/12">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600">
              <UploadCloud className="h-6 w-6" />
            </div>
            <div className="text-left">
              <p className="text-base font-extrabold">
                Glisse une capture, un QR code ou une note vocale ici
              </p>
              <p className="text-base opacity-70">Image (.png/.jpg), audio (.ogg/.mp3/.wav) ou texte</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickText.trim()) return;
              onPasteAnalyze(quickText.trim());
              setQuickText('');
            }}
            className="flex flex-1 gap-2"
          >
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Ou colle directement un SMS, lien ou message WhatsApp à vérifier…"
              className={`min-h-[48px] flex-1 rounded-xl border px-3.5 text-base ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-900'
              }`}
            />
            <button
              type="submit"
              disabled={!quickText.trim()}
              className="min-h-[48px] rounded-xl bg-blue-600 px-5 text-base font-bold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
            >
              Analyser
            </button>
          </form>
        </div>
      </div>

      {/* Charts Row: 30-Day Curve + Scam Types */}
      <div className="grid grid-cols-12 gap-4">
        <div className={`col-span-7 rounded-2xl border p-5 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">Activité sur 30 jours</h2>
            {demoEnabled && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-base font-bold text-amber-900">
                Inclut Démo
              </span>
            )}
          </div>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="mt-3 h-32 w-full overflow-visible"
            role="img"
            aria-label="Courbe des vérifications sur 30 jours"
          >
            <line
              x1={0}
              y1={chartHeight - 14}
              x2={chartWidth}
              y2={chartHeight - 14}
              stroke="currentColor"
              strokeOpacity={0.15}
            />
            <polyline
              fill="none"
              stroke="#2563eb"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          </svg>
          <div className="flex justify-between text-base opacity-65">
            <span>Il y a 30 j</span>
            <span>Il y a 15 j</span>
            <span>Aujourd’hui</span>
          </div>
        </div>

        <div className={`col-span-5 rounded-2xl border p-5 ${cardClass}`}>
          <h2 className="text-base font-extrabold">Types d’arnaques repérés</h2>
          {typeBreakdown.length === 0 ? (
            <p className="mt-6 text-base opacity-70">Aucune alerte enregistrée.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {typeBreakdown.map(([name, count]) => {
                const maxCount = typeBreakdown[0][1] || 1;
                const pct = Math.round((count / maxCount) * 100);
                return (
                  <div key={name} className="space-y-1">
                    <div className="flex justify-between text-base font-bold">
                      <span className="truncate pr-2">{name}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filterable List with Detail Inspector */}
      <div className={`rounded-2xl border p-5 ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold">Historique filtrable et détails</h2>

          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer par texte ou type…"
                className={`min-h-[40px] rounded-xl border pl-9 pr-3 text-base ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-900'
                }`}
              />
            </div>

            <div className="inline-flex items-center gap-1">
              <Filter className="h-4 w-4 opacity-60" />
              {(['all', 'danger', 'caution', 'safe'] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setFilterLevel(lv)}
                  className={`min-h-[38px] rounded-lg px-2.5 text-base font-bold cursor-pointer ${
                    filterLevel === lv
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lv === 'all'
                    ? 'Tous'
                    : lv === 'danger'
                      ? 'Danger'
                      : lv === 'caution'
                        ? 'Prudence'
                        : 'Aucun signe'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
          {filteredList.length === 0 ? (
            <p className="py-6 text-center text-base opacity-70">Aucun élément pour ce filtre.</p>
          ) : (
            filteredList.map((entry) => {
              const isSelected = selectedVerdict?.createdAt === entry.verdict.createdAt;
              const pill =
                entry.verdict.level === 'danger'
                  ? 'bg-red-100 text-red-800'
                  : entry.verdict.level === 'caution'
                    ? 'bg-orange-100 text-orange-800'
                    : 'bg-green-100 text-green-800';
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectVerdict(entry.verdict)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/35'
                      : isDark
                        ? 'border-slate-800 bg-slate-800/50 hover:border-slate-600'
                        : 'border-slate-200 bg-slate-50/60 hover:border-blue-400'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-base font-bold ${pill}`}>
                        {entry.verdict.levelLabel}
                      </span>
                      <span className="text-base font-bold opacity-80">
                        {entry.verdict.typeArnaque}
                      </span>
                      {entry.isDemo && (
                        <span className="rounded bg-amber-200 px-1.5 py-0.5 text-base font-extrabold text-amber-950">
                          Démo
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-base">
                      {entry.verdict.prepared.originalText || 'Capture analysée'}
                    </p>
                  </div>
                  <span className="shrink-0 text-base font-extrabold">
                    {entry.verdict.score}/100
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
