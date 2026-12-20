import { Bell, LogIn, LogOut, Settings, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { ScamTypeBadge } from '../components/Badges';
import { SENEGAL_ZONES } from '../data/mockData';
import type { Language, PageId, ScamReport, UserProfile } from '../types/scam';

interface ProfilePageProps {
  profile: UserProfile;
  reports: ScamReport[];
  language: Language;
  onUpdateProfile: (next: UserProfile) => void;
  onChangeLanguage: (lang: Language) => void;
  onNavigate: (page: PageId) => void;
}

export function ProfilePage({
  profile,
  reports,
  language,
  onUpdateProfile,
  onChangeLanguage,
  onNavigate,
}: ProfilePageProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState(profile.name || 'Awa Ndiaye');
  const [phoneInput, setPhoneInput] = useState(profile.phone || '+221 77 654 32 10');
  const [cityInput, setCityInput] = useState(profile.city || 'Dakar - Plateau');
  const [emailInput, setEmailInput] = useState(profile.email || 'awa.ndiaye@exemple.sn');

  const userReports = reports.filter(
    (r) =>
      r.reporterName.toLowerCase() === profile.name.toLowerCase() ||
      r.reporterName === 'Moussa D.'
  );

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      isAuthenticated: true,
      name: nameInput.trim() || 'Citoyen Sénégal',
      phone: phoneInput.trim(),
      city: cityInput,
      email: emailInput.trim(),
    });
  };

  if (!profile.isAuthenticated) {
    return (
      <div className="mx-auto max-w-md space-y-6 animate-fade-up">
        <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md">
          <h1 className="font-display text-2xl font-bold">
            {authMode === 'login' ? 'Connexion citoyenne' : 'Créer un compte'}
          </h1>
          <p className="mt-1 text-xs text-white/90">
            Session locale simulée pour le prototype : suivez vos signalements et vos alertes.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
              }`}
            >
              S’inscrire
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Nom complet</label>
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Téléphone (+221)
              </label>
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ville / Zone
                  </label>
                  <select
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                  >
                    {SENEGAL_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF8243] px-5 py-3 text-sm font-bold text-white hover:opacity-95 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>{authMode === 'login' ? 'Accéder à mon profil' : 'Créer mon profil'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCE883] text-[#0D2626]">
            <UserCheck className="h-7 w-7" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">{profile.name}</h1>
            <p className="text-sm text-white/90">
              {profile.phone} · {profile.city}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUpdateProfile({ ...profile, isAuthenticated: false })}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Se déconnecter</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Settings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#0B192C]" />
            <h2 className="font-display text-lg font-bold text-[#0B192C]">
              Paramètres du compte
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Langue de l’interface
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeLanguage('fr')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  language === 'fr'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                Français
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('wo')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  language === 'wo'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                Wolof (Beta)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 border border-slate-200">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-[#0B192C]">Alertes régionales</p>
                <p className="text-xs text-slate-500">Nouvelles arnaques à {profile.city}</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={profile.notificationsEnabled}
              onChange={(e) =>
                onUpdateProfile({ ...profile, notificationsEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Reports History */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2 className="font-display text-lg font-bold text-[#0B192C]">
                Historique des signalements
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              + Nouveau signalement
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {userReports.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                Vous n’avez encore soumis aucun signalement avec ce compte.
              </p>
            ) : (
              userReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-slate-200 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ScamTypeBadge type={rep.type} language={language} />
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                      Publié
                    </span>
                  </div>
                  <p className="mt-2 text-slate-800">{rep.description}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                    {rep.phone && <span>Tél : {rep.phone}</span>}
                    {rep.linkOrAccount && <span>Lien/Compte : {rep.linkOrAccount}</span>}
                    <span>Zone : {rep.zone}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
