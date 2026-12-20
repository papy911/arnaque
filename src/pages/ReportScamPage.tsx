import { CheckCircle2, Flag, ImagePlus, MapPin, Phone, Link2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SENEGAL_ZONES } from '../data/mockData';
import { SCAM_TYPE_LABELS } from '../i18n/translations';
import type { Language, PageId, ScamReport, ScamType } from '../types/scam';

interface ReportScamPageProps {
  language: Language;
  defaultReporterName: string;
  prefillIdentifier?: string;
  onAddReport: (
    report: Omit<ScamReport, 'id' | 'createdAt' | 'status' | 'confirmations'>
  ) => ScamReport;
  onNavigate: (page: PageId) => void;
}

export function ReportScamPage({
  language,
  defaultReporterName,
  prefillIdentifier = '',
  onAddReport,
  onNavigate,
}: ReportScamPageProps) {
  const looksLikePhone = /^(\+?221)?[\s.-]*(7[05678]|33)/.test(prefillIdentifier.trim());
  const [type, setType] = useState<ScamType>('mobile_money');
  const [phone, setPhone] = useState(looksLikePhone ? prefillIdentifier : '');
  const [linkOrAccount, setLinkOrAccount] = useState(
    prefillIdentifier && !looksLikePhone ? prefillIdentifier : ''
  );
  const [zone, setZone] = useState(SENEGAL_ZONES[0]);
  const [description, setDescription] = useState('');
  const [screenshotName, setScreenshotName] = useState<string | undefined>();
  const [screenshotPreview, setScreenshotPreview] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [submittedReport, setSubmittedReport] = useState<ScamReport | null>(null);

  const scamTypes = Object.keys(SCAM_TYPE_LABELS.fr) as ScamType[];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!phone.trim() && !linkOrAccount.trim()) {
      setError('Veuillez indiquer au moins un numéro de téléphone ou un lien / compte suspect.');
      return;
    }
    if (description.trim().length < 15) {
      setError('Veuillez décrire brièvement la situation (au moins 15 caractères).');
      return;
    }

    const created = onAddReport({
      type,
      phone: phone.trim() || undefined,
      linkOrAccount: linkOrAccount.trim() || undefined,
      zone,
      description: description.trim(),
      screenshotName,
      screenshotPreview,
      reporterName: defaultReporterName || 'Citoyen anonyme',
    });

    setSubmittedReport(created);
    setPhone('');
    setLinkOrAccount('');
    setDescription('');
    setScreenshotName(undefined);
    setScreenshotPreview(undefined);
  };

  if (submittedReport) {
    return (
      <div className="mx-auto max-w-2xl animate-fade-up rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-[#0B192C]">
          Merci ! Votre signalement a été enregistré
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Votre contribution aide d’autres citoyens au Sénégal à éviter ce piège. L’identifiant
          signalé est désormais consultable dans l’outil de vérification.
        </p>

        <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-left text-sm border border-slate-200">
          <p className="font-semibold text-[#0B192C]">
            Type : {SCAM_TYPE_LABELS[language][submittedReport.type]}
          </p>
          {submittedReport.phone && (
            <p className="mt-1 text-slate-700">Numéro : {submittedReport.phone}</p>
          )}
          {submittedReport.linkOrAccount && (
            <p className="mt-1 text-slate-700">Lien / Compte : {submittedReport.linkOrAccount}</p>
          )}
          <p className="mt-1 text-slate-500">Zone : {submittedReport.zone}</p>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setSubmittedReport(null)}
            className="rounded-xl bg-[#0B192C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132c4d] cursor-pointer"
          >
            Faire un autre signalement
          </button>
          <button
            type="button"
            onClick={() => onNavigate('verify')}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Vérifier un numéro
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            Retour au tableau de bord
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FCE883] px-3 py-1 text-xs font-bold text-[#0D2626]">
          <Flag className="h-3.5 w-3.5 text-[#069494]" />
          <span>Signalement citoyen simple et rapide</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Signaler une arnaque</h1>
        <p className="mt-1.5 text-sm text-white/90">
          Partagez un numéro, un lien ou une méthode d’escroquerie pour alerter la communauté.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        {/* Scam Type */}
        <div>
          <label className="block text-sm font-semibold text-[#0B192C]">
            1. Quel type d’arnaque souhaitez-vous signaler ?
          </label>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {scamTypes.map((item) => {
              const selected = type === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setType(item)}
                  className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {SCAM_TYPE_LABELS[language][item]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Phone & Link */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="phone" className="block text-sm font-semibold text-[#0B192C]">
              2. Numéro de téléphone suspect
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 123 45 67"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">Format sénégalais (+221 77 / 78 / 76 / 70)</p>
          </div>

          <div>
            <label htmlFor="linkOrAccount" className="block text-sm font-semibold text-[#0B192C]">
              3. Lien ou compte suspect (optionnel)
            </label>
            <div className="relative mt-1.5">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="linkOrAccount"
                type="text"
                value={linkOrAccount}
                onChange={(e) => setLinkOrAccount(e.target.value)}
                placeholder="Ex: wave-bonus.com ou @faux_compte"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>
        </div>

        {/* Zone */}
        <div>
          <label htmlFor="zone" className="block text-sm font-semibold text-[#0B192C]">
            4. Zone / Ville concernée
          </label>
          <div className="relative mt-1.5">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              id="zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {SENEGAL_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-semibold text-[#0B192C]">
            5. Décrivez ce qui s’est passé
          </label>
          <textarea
            id="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Expliquez comment la personne vous a contacté, ce qu'elle a demandé (code PIN, acompte Wave, frais de dossier...)"
            className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Screenshot Upload */}
        <div>
          <label className="block text-sm font-semibold text-[#0B192C]">
            6. Capture d’écran (optionnel)
          </label>
          {!screenshotPreview ? (
            <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-6 text-center transition hover:border-emerald-400 hover:bg-emerald-50/30">
              <ImagePlus className="h-8 w-8 text-slate-400" />
              <span className="mt-2 text-sm font-medium text-slate-700">
                Cliquez pour ajouter une capture d’écran (SMS, WhatsApp, profil)
              </span>
              <span className="mt-1 text-xs text-slate-500">PNG, JPG jusqu’à 5 Mo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-3">
                <img
                  src={screenshotPreview}
                  alt="Aperçu capture"
                  className="h-14 w-14 rounded-lg object-cover border border-slate-200"
                />
                <div>
                  <p className="text-sm font-medium text-slate-800">{screenshotName}</p>
                  <p className="text-xs text-emerald-700">Image prête pour le signalement</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setScreenshotName(undefined);
                  setScreenshotPreview(undefined);
                }}
                className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                aria-label="Supprimer l'image"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="w-full rounded-xl bg-[#FF8243] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 cursor-pointer"
          >
            Soumettre le signalement
          </button>
        </div>
      </form>
    </div>
  );
}
