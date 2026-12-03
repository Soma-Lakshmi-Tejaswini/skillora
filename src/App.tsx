import React, { useEffect } from 'react';
import { WorkspaceShell } from './components/WorkspaceShell';
import { SkilloraProvider, useSkillora } from './context/SkilloraContext';
import { AgentCentrePage, AlertsPage } from './pages/AlertsAndAgentsPages';
import {
  ApplicationTrackerPage,
  MockInterviewPage,
  PeersPage,
} from './pages/ApplicationsAndPeersPages';
import { AssessmentPage } from './pages/AssessmentPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { DiscoveryClearPage, DiscoveryStuckPage } from './pages/DiscoverySubPages';
import { LandingPage } from './pages/LandingPage';
import { MentorPage, SettingsPage } from './pages/MentorAndSettingsPages';
import { OnboardingPage } from './pages/OnboardingPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import {
  JourneyReplayPage,
  PortfolioPage,
  SkillPassportPage,
} from './pages/PassportAndPortfolioPages';
import { ProjectLabPage } from './pages/ProjectLabPage';
import { PublicSharePage } from './pages/PublicSharePage';
import { ResumeCoverLetterPage } from './pages/ResumeCoverLetterPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { SimulatorPage } from './pages/SimulatorPage';

const SkilloraRouter: React.FC = () => {
  const { activePage, twin, isBooting, publicShareSlug } = useSkillora();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activePage, isBooting, publicShareSlug]);

  if (publicShareSlug) {
    return <PublicSharePage slug={publicShareSlug} />;
  }

  if (isBooting) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-300 flex items-center justify-center text-sm">
        Initializing Skillora...
      </div>
    );
  }

  if (!twin) {
    if (activePage === 'auth') return <AuthPage />;
    return <LandingPage />;
  }

  if (activePage === 'landing') return <LandingPage />;
  if (activePage === 'auth') return <AuthPage />;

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

  return <WorkspaceShell>{renderWorkspacePage()}</WorkspaceShell>;
};

export default function App() {
  return (
    <SkilloraProvider>
      <SkilloraRouter />
    </SkilloraProvider>
  );
}
