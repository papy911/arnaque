import { useState } from 'react';
import { DesktopSidebar } from './components/DesktopSidebar';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { EmergencySOSModal } from './components/EmergencySOSModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar } from './components/Navbar';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { AwarenessPage } from './pages/AwarenessPage';
import { CommunityAlertsPage } from './pages/CommunityAlertsPage';
import { HomeDashboardPage } from './pages/HomeDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportScamPage } from './pages/ReportScamPage';
import { VerifyPage } from './pages/VerifyPage';
import {
  confirmReportByIdentifier,
  loadCommunityAlerts,
  loadReports,
  saveReport,
} from './services/scamDatabase';
import type { CommunityAlert, Language, PageId, ScamReport, UserProfile } from './types/scam';

const PROFILE_STORAGE_KEY = 'alerte_arnaque_sn_profile_v1';

const DEFAULT_PROFILE: UserProfile = {
  isAuthenticated: false,
  name: 'Awa Ndiaye',
  phone: '+221 77 654 32 10',
  city: 'Dakar - Plateau',
  email: 'awa.ndiaye@exemple.sn',
  notificationsEnabled: true,
  preferredLanguage: 'fr',
};

function loadInitialProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<UserProfile>) };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_PROFILE;
}

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [profile, setProfile] = useState<UserProfile>(() => loadInitialProfile());
  const [language, setLanguage] = useState<Language>(profile.preferredLanguage);
  const [reports, setReports] = useState<ScamReport[]>(() => loadReports());
  const [alerts] = useState<CommunityAlert[]>(() => loadCommunityAlerts());
  const [verifyPrefill, setVerifyPrefill] = useState('');
  const [reportPrefill, setReportPrefill] = useState('');
  const [selectedAlert, setSelectedAlert] = useState<CommunityAlert | null>(null);
  const [sosOpen, setSosOpen] = useState(false);

  const updateProfile = (next: UserProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0 });
  };

  const handleQuickVerify = (query: string) => {
    setVerifyPrefill(query);
    handleNavigate('verify');
  };

  const handleAddReport = (
    input: Omit<ScamReport, 'id' | 'createdAt' | 'status' | 'confirmations'>
  ): ScamReport => {
    const created = saveReport(input);
    setReports((prev) => [created, ...prev]);
    setReportPrefill('');
    return created;
  };

  const handleConfirmIdentifier = (query: string) => {
    const updated = confirmReportByIdentifier(query);
    setReports(updated);
  };

  const handleReportIdentifier = (query: string) => {
    setReportPrefill(query);
    handleNavigate('report');
  };

  const handleSelectAlertFromDashboard = (alert: CommunityAlert) => {
    setSelectedAlert(alert);
    handleNavigate('alerts');
  };

  const toggleLanguage = () => {
    const next = language === 'fr' ? 'wo' : 'fr';
    setLanguage(next);
    updateProfile({ ...profile, preferredLanguage: next });
  };

  return (
    <div className="flex min-h-screen bg-[#F6FAFA] text-[#0D2626]">
      <DesktopSidebar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        language={language}
        onOpenSOS={() => setSosOpen(true)}
        totalReportsCount={reports.reduce((acc, r) => acc + r.confirmations, 0)}
      />

      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <Navbar
          currentPage={currentPage}
          onNavigate={handleNavigate}
          language={language}
          onToggleLanguage={toggleLanguage}
          isAuthenticated={profile.isAuthenticated}
          userName={profile.name}
          onOpenSOS={() => setSosOpen(true)}
          onQuickVerify={handleQuickVerify}
        />

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {currentPage === 'dashboard' && (
          <HomeDashboardPage
            reports={reports}
            alerts={alerts}
            language={language}
            onNavigate={handleNavigate}
            onQuickVerify={handleQuickVerify}
            onSelectAlert={handleSelectAlertFromDashboard}
            onOpenSOS={() => setSosOpen(true)}
          />
        )}

        {currentPage === 'report' && (
          <ReportScamPage
            key={reportPrefill || 'default-report'}
            language={language}
            defaultReporterName={profile.isAuthenticated ? profile.name : 'Citoyen sénégalais'}
            prefillIdentifier={reportPrefill}
            onAddReport={handleAddReport}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'verify' && (
          <VerifyPage
            key={verifyPrefill || 'verify-default'}
            reports={reports}
            language={language}
            initialQuery={verifyPrefill}
            onNavigate={handleNavigate}
            onConfirmIdentifier={handleConfirmIdentifier}
            onReportIdentifier={handleReportIdentifier}
          />
        )}

        {currentPage === 'assistant' && <AIAssistantPage language={language} />}

        {currentPage === 'alerts' && (
          <CommunityAlertsPage
            alerts={alerts}
            language={language}
            selectedAlert={selectedAlert}
            onSelectAlert={setSelectedAlert}
          />
        )}

        {currentPage === 'awareness' && <AwarenessPage />}

        {currentPage === 'profile' && (
          <ProfilePage
            profile={profile}
            reports={reports}
            language={language}
            onUpdateProfile={updateProfile}
            onChangeLanguage={(lang) => {
              setLanguage(lang);
              updateProfile({ ...profile, preferredLanguage: lang });
            }}
            onNavigate={handleNavigate}
          />
        )}
        </main>

        <footer className="mt-auto">
          <DisclaimerBanner language={language} />
          <div className="bg-[#069494] py-4 px-4 text-center text-xs text-white/90">
            <p>
              <span className="font-bold text-[#FCE883]">AlerteArnaque.sn</span> — Prototype citoyen
              de prévention contre les arnaques au Sénégal · Aar sa bopp, aar askan wi.
            </p>
          </div>
        </footer>
      </div>

      <MobileBottomNav
        currentPage={currentPage}
        onNavigate={handleNavigate}
        language={language}
      />

      <EmergencySOSModal
        isOpen={sosOpen}
        onClose={() => setSosOpen(false)}
        onNavigate={handleNavigate}
      />
    </div>
  );
}

export default App;
