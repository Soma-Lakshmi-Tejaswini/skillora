import React, { Suspense, lazy, useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceShell } from './components/WorkspaceShell';
import { SkilloraProvider, useSkillora } from './context/SkilloraContext';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  chunkKey: string
) {
  return lazy(async (): Promise<{ default: T }> => {
    try {
      const mod = await factory();
      try {
        window.sessionStorage.removeItem(`skillora_chunk_retry_${chunkKey}`);
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return mod;
    } catch (firstErr) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        return await factory();
      } catch (secondErr) {
        try {
          const flag = `skillora_chunk_retry_${chunkKey}`;
          if (!window.sessionStorage.getItem(flag)) {
            window.sessionStorage.setItem(flag, '1');
            window.location.reload();
          }
        } catch {
          // Ignore storage errors in restricted contexts
        }
        throw secondErr instanceof Error ? secondErr : firstErr;
      }
    }
  });
}

const AgentCentrePage = lazyWithRetry(
  () => import('./pages/AlertsAndAgentsPages').then((m) => ({ default: m.AgentCentrePage })),
  'agent-centre'
);
const AlertsPage = lazyWithRetry(
  () => import('./pages/AlertsAndAgentsPages').then((m) => ({ default: m.AlertsPage })),
  'alerts'
);
const ApplicationTrackerPage = lazyWithRetry(
  () =>
    import('./pages/ApplicationsAndPeersPages').then((m) => ({
      default: m.ApplicationTrackerPage,
    })),
  'applications'
);
const MockInterviewPage = lazyWithRetry(
  () => import('./pages/ApplicationsAndPeersPages').then((m) => ({ default: m.MockInterviewPage })),
  'interview'
);
const PeersPage = lazyWithRetry(
  () => import('./pages/ApplicationsAndPeersPages').then((m) => ({ default: m.PeersPage })),
  'peers'
);
const AssessmentPage = lazyWithRetry(
  () => import('./pages/AssessmentPage').then((m) => ({ default: m.AssessmentPage })),
  'assessment'
);
const AuthPage = lazyWithRetry(
  () => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })),
  'auth'
);
const DashboardPage = lazyWithRetry(
  () => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
  'dashboard'
);
const DiscoveryPage = lazyWithRetry(
  () => import('./pages/DiscoveryPage').then((m) => ({ default: m.DiscoveryPage })),
  'discovery'
);
const DiscoveryClearPage = lazyWithRetry(
  () => import('./pages/DiscoverySubPages').then((m) => ({ default: m.DiscoveryClearPage })),
  'discovery-clear'
);
const DiscoveryStuckPage = lazyWithRetry(
  () => import('./pages/DiscoverySubPages').then((m) => ({ default: m.DiscoveryStuckPage })),
  'discovery-stuck'
);
const LandingPage = lazyWithRetry(
  () => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
  'landing'
);
const MentorPage = lazyWithRetry(
  () => import('./pages/MentorAndSettingsPages').then((m) => ({ default: m.MentorPage })),
  'mentor'
);
const SettingsPage = lazyWithRetry(
  () => import('./pages/MentorAndSettingsPages').then((m) => ({ default: m.SettingsPage })),
  'settings'
);
const OnboardingPage = lazyWithRetry(
  () => import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
  'onboarding'
);
const OpportunitiesPage = lazyWithRetry(
  () => import('./pages/OpportunitiesPage').then((m) => ({ default: m.OpportunitiesPage })),
  'opportunities'
);
const JourneyReplayPage = lazyWithRetry(
  () => import('./pages/PassportAndPortfolioPages').then((m) => ({ default: m.JourneyReplayPage })),
  'journey'
);
const PortfolioPage = lazyWithRetry(
  () => import('./pages/PassportAndPortfolioPages').then((m) => ({ default: m.PortfolioPage })),
  'portfolio'
);
const SkillPassportPage = lazyWithRetry(
  () => import('./pages/PassportAndPortfolioPages').then((m) => ({ default: m.SkillPassportPage })),
  'passport'
);
const ProjectLabPage = lazyWithRetry(
  () => import('./pages/ProjectLabPage').then((m) => ({ default: m.ProjectLabPage })),
  'project-lab'
);
const PublicSharePage = lazyWithRetry(
  () => import('./pages/PublicSharePage').then((m) => ({ default: m.PublicSharePage })),
  'public-share'
);
const ResumeCoverLetterPage = lazyWithRetry(
  () =>
    import('./pages/ResumeCoverLetterPage').then((m) => ({ default: m.ResumeCoverLetterPage })),
  'resume'
);
const RoadmapPage = lazyWithRetry(
  () => import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage })),
  'roadmap'
);
const SimulatorPage = lazyWithRetry(
  () => import('./pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })),
  'simulator'
);

const RouteLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="min-h-[240px] bg-[#070B14] text-slate-300 flex items-center justify-center text-sm"
  >
    Loading workspace view...
  </div>
);

const SkilloraRouter: React.FC = () => {
  const { activePage, setActivePage, twin, isBooting, publicShareSlug } = useSkillora();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activePage, isBooting, publicShareSlug]);

  if (publicShareSlug) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <PublicSharePage slug={publicShareSlug} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (isBooting) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-[#070B14] text-slate-300 flex items-center justify-center text-sm"
      >
        Initializing Skillora...
      </div>
    );
  }

  if (!twin) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          {activePage === 'auth' ? <AuthPage /> : <LandingPage />}
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (activePage === 'landing') {
    return (
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <LandingPage />
        </Suspense>
      </ErrorBoundary>
    );
  }
  if (activePage === 'auth') {
    return (
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <AuthPage />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const renderWorkspacePage = () => {
    switch (activePage) {
      case 'onboarding':
        return <OnboardingPage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'discovery':
        return <DiscoveryPage />;
      case 'discovery-stuck':
        return <DiscoveryStuckPage />;
      case 'discovery-clear':
        return <DiscoveryClearPage />;
      case 'simulator':
        return <SimulatorPage />;
      case 'assessment':
        return <AssessmentPage />;
      case 'roadmap':
        return <RoadmapPage />;
      case 'project-lab':
        return <ProjectLabPage />;
      case 'passport':
        return <SkillPassportPage />;
      case 'portfolio':
        return <PortfolioPage />;
      case 'journey':
        return <JourneyReplayPage />;
      case 'opportunities':
        return <OpportunitiesPage />;
      case 'applications':
        return <ApplicationTrackerPage />;
      case 'resume':
        return <ResumeCoverLetterPage />;
      case 'interview':
        return <MockInterviewPage />;
      case 'peers':
        return <PeersPage />;
      case 'mentor':
        return <MentorPage />;
      case 'alerts':
        return <AlertsPage />;
      case 'agents':
        return <AgentCentrePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <ErrorBoundary onReset={() => setActivePage('dashboard')}>
      <WorkspaceShell>
        <Suspense fallback={<RouteLoadingFallback />}>{renderWorkspacePage()}</Suspense>
      </WorkspaceShell>
    </ErrorBoundary>
  );
};

export default function App() {
  return (
    <SkilloraProvider>
      <SkilloraRouter />
    </SkilloraProvider>
  );
}
