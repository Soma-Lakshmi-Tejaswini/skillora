import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Bot,
  Briefcase,
  Check,
  CheckSquare,
  Compass,
  Copy,
  Cpu,
  Eye,
  FileText,
  FlaskConical,
  FolderGit2,
  GitCompare,
  Globe,
  History,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Share2,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type { PageId, StudentTwin } from '../types/skillora';

interface NavGroup {
  label: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [{ id: 'dashboard', label: 'Overview', icon: LayoutDashboard }],
  },
  {
    label: 'Level 1 · Self Discovery',
    items: [{ id: 'discovery', label: 'Career Discovery', icon: Compass }],
  },
  {
    label: 'Level 2 · Exploration',
    items: [{ id: 'simulator', label: 'Future Simulator', icon: GitCompare }],
  },
  {
    label: 'Level 3 · Assessment',
    items: [{ id: 'assessment', label: 'Skill Intelligence', icon: Target }],
  },
  {
    label: 'Level 4 · Learning & Project Lab',
    items: [
      { id: 'roadmap', label: 'Learning', icon: Sparkles },
      { id: 'project-lab', label: 'Project Lab', icon: FlaskConical },
    ],
  },
  {
    label: 'Level 5 · Skill Proof',
    items: [
      { id: 'passport', label: 'Skill Passport', icon: Award },
      { id: 'portfolio', label: 'AI Portfolio', icon: FolderGit2 },
      { id: 'journey', label: 'Journey Replay', icon: History },
    ],
  },
  {
    label: 'Level 6 · Opportunities',
    items: [
      { id: 'opportunities', label: 'Opportunity Hub', icon: Briefcase },
      { id: 'applications', label: 'Application Tracker', icon: CheckSquare },
      { id: 'resume', label: 'Resume & Cover Letter', icon: FileText },
      { id: 'interview', label: 'Mock Interview', icon: MessageSquareText },
      { id: 'peers', label: 'Peer Team Lab', icon: Users },
    ],
  },
  {
    label: 'Level 7 · Intelligence',
    items: [
      { id: 'mentor', label: 'AI Career Mentor', icon: Bot },
      { id: 'alerts', label: 'Smart Alerts', icon: Bell },
      { id: 'agents', label: 'Agent Centre', icon: Cpu },
      { id: 'settings', label: 'Profile & Settings', icon: Settings },
    ],
  },
];

const PAGE_TITLES: Record<PageId, { level: string; title: string }> = {
  landing: { level: 'Skillora', title: 'Home' },
  auth: { level: 'Access', title: 'Sign In' },
  onboarding: { level: 'Setup', title: 'Student Onboarding' },
  dashboard: { level: 'Workspace', title: 'Career Digital Twin Dashboard' },
  discovery: { level: 'Level 1 · Self Discovery', title: 'Career Discovery' },
  'discovery-stuck': { level: 'Level 1 · Self Discovery', title: 'Interactive AI Discovery (Stuck In?)' },
  'discovery-clear': { level: 'Level 1 · Self Discovery', title: 'Role-Interest Discovery Assessment' },
  simulator: { level: 'Level 2 · Career Exploration', title: 'Career Future Simulator' },
  assessment: { level: 'Level 3 · Skill Assessment', title: 'Skill Gap & Challenges' },
  roadmap: { level: 'Level 4 · Learning & Project Lab', title: 'Learning Path, Videos & Practice' },
  'project-lab': { level: 'Level 4 · Learning & Project Lab', title: 'AI Project Lab & Build Guide' },
  passport: { level: 'Level 5 · Skill Proof & Identity', title: 'Skill Passport' },
  portfolio: { level: 'Level 5 · Skill Proof & Identity', title: 'AI Portfolio Builder' },
  journey: { level: 'Level 5 · Skill Proof & Identity', title: 'Career Journey Replay' },
  opportunities: { level: 'Level 6 · Career Readiness', title: 'Job & Internship Hub' },
  applications: { level: 'Level 6 · Career Readiness', title: 'Application Tracker' },
  resume: { level: 'Level 6 · Career Readiness', title: 'AI Resume & Cover Letter Studio' },
  interview: { level: 'Level 6 · Career Readiness', title: 'AI Mock Interview' },
  peers: { level: 'Level 6 · Career Readiness', title: 'Peer Learning & Team Formation' },
  mentor: { level: 'Level 7 · Continuous Intelligence', title: 'AI Career Mentor & Analytics' },
  alerts: { level: 'Level 7 · Continuous Intelligence', title: 'Smart Opportunity Alerts' },
  agents: { level: 'Level 7 · Continuous Intelligence', title: 'Agent Intelligence Centre' },
  settings: { level: 'Account', title: 'Profile & Settings' },
};

export const WorkspaceShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    twin,
    activePage,
    setActivePage,
    logoutUser,
    isExampleStudent,
    globalError,
    clearError,
    apiFetch,
    updateTwinState,
    getPublicShareUrl,
    getSharedAppUrl,
    openPublicSharePreview,
  } = useSkillora();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'profile' | 'app' | null>(null);
  const [togglingShare, setTogglingShare] = useState(false);

  useEffect(() => {
    if (!shareModalOpen && !mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShareModalOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shareModalOpen, mobileMenuOpen]);

  const meta = PAGE_TITLES[activePage];

  const handleCopy = async (text: string, which: 'profile' | 'app') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTogglePublicShare = async (enabled: boolean) => {
    try {
      setTogglingShare(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/portfolio/share', {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      updateTwinState(res.twin);
    } finally {
      setTogglingShare(false);
    }
  };

  const handleSelectPage = (id: PageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0A101E] border-r border-slate-800/80">
      <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleSelectPage('dashboard')}
          className="text-lg font-bold tracking-tight text-slate-100 hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
        >
          Skillora
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-100"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {twin && (
        <div className="px-4 py-3.5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-sm font-semibold text-indigo-300 shrink-0">
              {twin.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-slate-100 truncate">{twin.name}</span>
                {isExampleStudent && (
                  <span className="text-[10px] font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-1.5 py-0.5 rounded shrink-0">
                    Example
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {twin.careerGoal} · <span className="font-mono tabular-nums">{twin.readiness.overallScore}/100</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace levels">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activePage === item.id ||
                  (item.id === 'discovery' &&
                    (activePage === 'discovery-stuck' || activePage === 'discovery-clear'));
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelectPage(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-indigo-500/15 text-indigo-200 border border-indigo-500/30'
                        : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-1.5">
        {isExampleStudent ? (
          <button
            type="button"
            onClick={() => handleSelectPage('auth')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Sign In (Optional)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={logoutUser}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Switch to Example Student</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-indigo-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#070B14]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-400 truncate">{meta.level}</div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-100 truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('alerts')}
              className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-700 hover:border-slate-500 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              aria-label={`Open Smart Alerts (${(twin?.notifications ?? []).filter((n) => !n.read && !n.dismissed).length} unread)`}
            >
              <Bell className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {(twin?.notifications ?? []).filter((n) => !n.read && !n.dismissed).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('landing')}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-700 hover:border-slate-500 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={shareModalOpen}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Share Link</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('mentor')}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Bot className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ask Mentor</span>
            </button>
          </div>
        </header>

        {shareModalOpen && twin && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          >
            <div className="max-w-lg w-full rounded-xl bg-[#0E1525] border border-slate-800 p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="share-modal-title" className="text-base font-bold text-slate-100">
                    Public Shareable Links
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Anyone who opens your link can view it directly without signing in.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                  aria-label="Close share dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Public Portfolio & Skill Passport Link */}
              <div className="p-4 rounded-xl bg-[#070B14] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Your Public Portfolio &amp; Passport Link</span>
                  </span>
                  <button
                    type="button"
                    disabled={togglingShare}
                    aria-pressed={twin.isPubliclyShared !== false}
                    onClick={() => handleTogglePublicShare(twin.isPubliclyShared === false)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                      twin.isPubliclyShared !== false
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {twin.isPubliclyShared !== false ? 'Public: ON' : 'Public: OFF'}
                  </button>
                </div>

                {twin.shareSlug && (
                  <>
                    <input
                      type="text"
                      readOnly
                      aria-label="Public portfolio and skill passport share URL"
                      value={getPublicShareUrl(twin.shareSlug)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 font-mono text-[11px] text-slate-200"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(getPublicShareUrl(twin.shareSlug!), 'profile')}
                        className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
                      >
                        {copiedKey === 'profile' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'profile' ? 'Copied!' : 'Copy Public Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShareModalOpen(false);
                          openPublicSharePreview(twin.shareSlug!);
                        }}
                        className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview Public View</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Public App Link */}
              <div className="p-4 rounded-xl bg-[#070B14] border border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-200">
                  Current App Link
                </div>
                <input
                  type="text"
                  readOnly
                  aria-label="Current application URL"
                  value={getSharedAppUrl()}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 font-mono text-[11px] text-slate-300"
                />
                {getSharedAppUrl().includes('ais-dev-') && (
                  <p className="text-[11px] text-amber-300/90 leading-relaxed">
                    You are currently on AI Studio&apos;s private preview (<code className="text-amber-200">ais-dev-</code>), which forces a Google cookie check for other visitors. For a link anyone can open with <strong>no cookies or login restrictions</strong>, click <strong>Deploy App</strong> (Cloud Run) in the top-right AI Studio toolbar and share the deployed link.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(getSharedAppUrl(), 'app')}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                >
                  {copiedKey === 'app' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'app' ? 'Copied App Link!' : 'Copy App Link'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {globalError && (
          <div
            role="alert"
            aria-live="polite"
            className="mx-4 sm:mx-8 mt-4 p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 flex items-start justify-between gap-3"
          >
            <p className="text-xs sm:text-sm text-rose-200">{globalError}</p>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-medium text-rose-300 hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 sm:px-8 py-6 max-w-[1280px] w-full mx-auto focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
