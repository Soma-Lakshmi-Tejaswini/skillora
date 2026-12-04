import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';

import type { PageId } from '../types/skillora';

const HERO_IMG = '/src/assets/images/hero_career_workspace_1796278286992.jpg';

const PILLARS: {
  num: string;
  title: string;
  summary: string;
  span: string;
  targetPage: PageId;
}[] = [
  {
    num: '01.',
    title: 'Discover Intelligence',
    summary:
      'Analyze personality traits, technical strengths, interests, and past projects to uncover high-fit technology careers with transparent reasoning.',
    span: 'lg:col-span-2',
    targetPage: 'discovery',
  },
  {
    num: '02.',
    title: 'Future Simulation',
    summary:
      'Compare multiple career tracks side-by-side and model What-If study schedules across realistic milestones and trade-offs.',
    span: 'lg:col-span-1',
    targetPage: 'simulator',
  },
  {
    num: '03.',
    title: 'Skill Intelligence',
    summary:
      'Pinpoint missing skills, pass adaptive coding and problem-solving challenges, and earn AI-assessed proof on your Skill Passport.',
    span: 'lg:col-span-1',
    targetPage: 'assessment',
  },
  {
    num: '04.',
    title: 'Learning & Project Lab',
    summary:
      'Follow a dynamic 90-day study roadmap and build evaluated beginner-to-advanced engineering projects with step-by-step guidance.',
    span: 'lg:col-span-2',
    targetPage: 'project-lab',
  },
  {
    num: '05.',
    title: 'Professional Growth',
    summary:
      'Publish an AI-synthesized portfolio, search live internships and entry-level roles with Google Search grounding, and rehearse mock interviews.',
    span: 'lg:col-span-1',
    targetPage: 'opportunities',
  },
  {
    num: '06.',
    title: 'Career Intelligence Agent',
    summary:
      'A central orchestrator maintains your live Career Digital Twin, tracks journey replay, and recommends your next best action.',
    span: 'lg:col-span-2',
    targetPage: 'mentor',
  },
];

const JOURNEY_STEPS = [
  '01. Self Discovery',
  '02. Career Exploration',
  '03. Skill Assessment',
  '04. Learning & Lab',
  '05. Skill Proof & Identity',
  '06. Readiness & Opportunities',
  '07. Continuous Intelligence',
];

export const LandingPage: React.FC = () => {
  const { setActivePage, startJourney, twin } = useSkillora();
  const [imgFailed, setImgFailed] = useState(false);

  const primaryAction = () => {
    startJourney('dashboard');
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-indigo-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#070B14]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActivePage('landing')}
            className="text-xl font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            Skillora
          </button>

          <nav aria-label="Primary sections" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#pillars" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Six Pillars
            </a>
            <a href="#journey" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Seven Levels
            </a>
            <a href="#architecture" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Multi-Agent Core
            </a>
            <button
              type="button"
              onClick={() => setActivePage(twin ? 'dashboard' : 'auth')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {twin ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={primaryAction}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {twin ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="max-w-[1280px] mx-auto px-6 focus:outline-none">
        {/* Hero Split */}
        <section className="py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium tracking-wide text-cyan-400">
              AI Career Ecosystem · Students &amp; Early-Career Builders
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-100 leading-[1.1] text-balance">
              Discover Your Potential. Experience Your Future. Prove Your Talent.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              Skillora pairs a living Career Digital Twin with ten coordinated Gemini AI agents—guiding students and job seekers from self-discovery and skill verification to evaluated projects, portfolios, and live opportunity matching.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={primaryAction}
                className="px-5 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{twin ? 'Continue to Workspace' : 'Create Student Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {!twin && (
                <button
                  type="button"
                  onClick={() => setActivePage('auth')}
                  className="px-5 py-3 rounded-lg border border-slate-700 hover:border-slate-500 text-sm font-semibold text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800/80 grid grid-cols-3 gap-4 text-xs text-slate-400">
              <div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">10</div>
                <div>Specialized AI Agents</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">7</div>
                <div>Progressive Levels</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">1</div>
                <div>Synced Digital Twin</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-800 bg-[#0E1525] relative">
              {!imgFailed ? (
                <img
                  src={HERO_IMG}
                  alt="Software and AI engineering workspace displaying Skillora analytics"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0E1525] to-[#131C31]">
                  <Compass className="w-10 h-10 text-cyan-400 mb-3" />
                  <p className="text-sm font-medium text-slate-200">
                    Skillora Career Digital Twin Workspace
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/85 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
                <span>Live Digital Twin · Skill Passport · Grounded Job Discovery</span>
                <span className="font-mono text-cyan-300">Powered by Gemini AI</span>
              </div>
            </div>
          </div>
        </section>

        {/* Six Pillars Bento */}
        <section id="pillars" className="py-14 border-t border-slate-800/80">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-cyan-400 mb-2">Connected Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 text-balance">
              Six integrated pillars built around measurable student progress
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.num}
                className={`${pillar.span} p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col justify-between gap-4`}
              >
                <div className="space-y-2.5">
                  <div className="font-mono text-xs font-semibold text-indigo-400">{pillar.num}</div>
                  <h3 className="text-lg font-semibold text-slate-100">{pillar.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{pillar.summary}</p>
                </div>
                <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
                  <span>Synced with Digital Twin</span>
                  <button
                    type="button"
                    onClick={() => startJourney(pillar.targetPage)}
                    className="text-cyan-400 hover:text-cyan-300 font-medium"
                  >
                    Start Journey
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Seven Levels */}
        <section id="journey" className="py-14 border-t border-slate-800/80">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium text-cyan-400">Flexible Progression</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 text-balance">
                Seven career levels without rigid lockouts
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Move freely across discovery, future simulation, adaptive skill challenges, project labs, verified passports, live job matching, and AI mentorship. Every completed action updates your readiness score transparently.
              </p>
            </div>
            <div className="lg:col-span-7 divide-y divide-slate-800/80 border border-slate-800/80 rounded-xl bg-[#0E1525]">
              {JOURNEY_STEPS.map((step) => (
                <div key={step} className="px-5 py-3.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200">{step}</span>
                  <span className="text-xs text-slate-400">Accessible Anytime</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Multi-Agent Core */}
        <section id="architecture" className="py-14 border-t border-slate-800/80">
          <div className="p-8 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
                <Layers className="w-4 h-4" />
                <span>Coordinated by Central Career Intelligence Agent</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-100 text-balance">
                Transparent evidence over vanity metrics
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed max-w-2xl">
                Readiness is computed directly from Skill Assessments (20%), evaluated Lab Projects (20%), Role Skill Coverage (20%), Learning Progress (15%), Mock Interviews (10%), Resume Quality (8%), and Portfolio &amp; Credentials (7%). AI-assessed skills are clearly separated from official third-party certifications, and opportunities combine live feeds, curated hackathons &amp; scholarships, or your own job links.
              </p>
              <div className="pt-2 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Live Gemini AI Agents
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  Transparent Readiness Formula
                </span>
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  Google Search Grounded Jobs
                </span>
              </div>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                type="button"
                onClick={primaryAction}
                className="px-5 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                {twin ? 'Open Workspace' : 'Get Started Free'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8 mt-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span>Skillora · AI-Powered Career Development Ecosystem</span>
          <span>Powered by Gemini AI · Built for Students &amp; Early-Career Builders</span>
        </div>
      </footer>
    </div>
  );
};
