import { useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  PenTool,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AnthologyCurationView } from './components/AnthologyCurationView';
import { ComplianceTrackerView } from './components/ComplianceTrackerView';
import { DuplicateInspectorView } from './components/DuplicateInspectorView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { OnboardingProfileScreen } from './components/OnboardingProfileScreen';
import { OverviewDashboard, type NavTab } from './components/OverviewDashboard';
import { PoemGradingView } from './components/PoemGradingView';
import { SettingsAndRolesView } from './components/SettingsAndRolesView';
import { SubmitPoemView } from './components/SubmitPoemView';
import { PoetryProvider, usePoetry } from './context/PoetryContext';

function PortalWorkspace() {
  const {
    authReady,
    user,
    profile,
    loadingData,
    refreshing,
    isAdmin,
    isTeacher,
    poems,
    refreshData,
    logout,
  } = usePoetry();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const studentAlreadySubmitted =
    !isTeacher && Boolean(user) && poems.some((p) => p.authorUid === user?.uid);

  useEffect(() => {
    if (authReady && user && profile && !isTeacher && activeTab === 'overview') {
      setActiveTab('submit');
    }
  }, [authReady, user, profile, isTeacher, activeTab]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <BookOpen className="w-8 h-8 text-blue-900 mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            Menyiapkan Portal SMPN 1 Sukowono...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (profile && !isAdmin && !profile.classOrSubject.trim()) {
    return <OnboardingProfileScreen />;
  }

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard; visible: boolean }[] = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard, visible: isTeacher },
    { id: 'submit', label: 'Kumpulkan Puisi', icon: PenTool, visible: true },
    {
      id: 'poems',
      label: isTeacher ? 'Karya & Penilaian' : 'Riwayat & Nilai',
      icon: ClipboardCheck,
      visible: true,
    },
    { id: 'duplicates', label: 'Deteksi Duplikat', icon: FileSearch, visible: isTeacher },
    { id: 'compliance', label: 'Pantau Guru & Siswa', icon: Users, visible: isTeacher },
    {
      id: 'anthology',
      label: isTeacher ? 'Kurasi Antologi' : 'Buku Antologi',
      icon: BookOpen,
      visible: true,
    },
    { id: 'settings', label: 'Pengaturan', icon: Settings, visible: true },
  ];

  const visibleNav = navItems.filter((item) => item.visible);

  const handleSelectTab = (id: NavTab) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const roleLabel = isAdmin ? 'Admin Literasi' : isTeacher ? 'Guru Penilai' : 'Siswa';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 justify-between">
        <div>
          <div className="px-5 py-5 border-b border-slate-200">
            <p className="font-serif text-lg font-semibold text-slate-900 leading-snug">
              Gema Pena
            </p>
            <p className="text-xs text-slate-500 mt-0.5">SMPN 1 Sukowono</p>
          </div>

          <nav className="p-3 space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {profile?.displayName || user.displayName || 'Pengguna'}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {roleLabel} · {profile?.classOrSubject || '-'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-white h-full border-r border-slate-200 flex flex-col justify-between p-4">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <p className="font-serif text-lg font-semibold text-slate-900">Gema Pena</p>
                  <p className="text-xs text-slate-500">SMPN 1 Sukowono</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-slate-500 hover:text-slate-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                        active
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-slate-700 truncate">
              SMPN 1 Sukowono / {visibleNav.find((n) => n.id === activeTab)?.label}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">
              {profile?.displayName || user.email} · {roleLabel}
            </span>
            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={refreshing}
              title="Muat ulang data terbaru dari server"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Memuat...' : 'Perbarui'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab(studentAlreadySubmitted ? 'poems' : 'submit')}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              {studentAlreadySubmitted ? 'Puisi Saya' : 'Tulis Puisi'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loadingData && !profile ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && isTeacher && (
                <OverviewDashboard onNavigate={handleSelectTab} />
              )}
              {activeTab === 'submit' && (
                <SubmitPoemView
                  onSubmitted={() => setActiveTab('poems')}
                  onGoToPoems={() => setActiveTab('poems')}
                />
              )}
              {activeTab === 'poems' && <PoemGradingView />}
              {activeTab === 'duplicates' && isTeacher && <DuplicateInspectorView />}
              {activeTab === 'compliance' && isTeacher && <ComplianceTrackerView />}
              {activeTab === 'anthology' && <AnthologyCurationView />}
              {activeTab === 'settings' && <SettingsAndRolesView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PoetryProvider>
        <PortalWorkspace />
      </PoetryProvider>
    </ErrorBoundary>
  );
}
