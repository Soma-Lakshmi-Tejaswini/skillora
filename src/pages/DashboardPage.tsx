import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  Bot,
  Briefcase,
  CheckCircle2,
  Circle,
  Compass,
  Cpu,
  FileText,
  FlaskConical,
  History,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ReadinessRadialGauge,
  SkillProgressBars,
  WeeklyMonthlyProgressChart,
} from '../components/Charts';
import { useSkillora } from '../context/SkilloraContext';
import type { StudentTwin } from '../types/skillora';

export const DashboardPage: React.FC = () => {
  const { twin, setActivePage, apiFetch, updateTwinState, setError } = useSkillora();
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState<'weekly' | 'monthly'>('weekly');
  const [generatingWeekly, setGeneratingWeekly] = useState(false);

  if (!twin) return null;

  const completedTasks = twin.roadmap
    ? twin.roadmap.milestones.flatMap((m) => m.tasks).filter((t) => t.completed)
    : [];
  const totalTasks = twin.roadmap
    ? twin.roadmap.milestones.flatMap((m) => m.tasks)
    : [];
  const nextRoadmapTasks = twin.roadmap
    ? twin.roadmap.milestones
        .flatMap((m) => m.tasks)
        .filter((t) => !t.completed)
        .slice(0, 3)
    : [];

  const evaluatedProjects = twin.projects.filter((p) => p.status === 'Evaluated');
  const latestChallenge = twin.challengeHistory[0];
  const unreadAlertsCount = (twin.notifications ?? []).filter((n) => !n.read && !n.dismissed).length;

  const studentSkillSet = new Set(twin.skills.map((s) => s.name.toLowerCase()));
  const topOpportunities = [...twin.opportunities]
    .map((opp) => {
      const matched = opp.requiredSkills.filter((r) => studentSkillSet.has(r.toLowerCase())).length;
      const pct = Math.round((matched / Math.max(1, opp.requiredSkills.length)) * 100);
      return { opp, pct };
    })
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  const handleGenerateWeeklyPlan = async () => {
    try {
      setGeneratingWeekly(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/agents/weekly-plan', {
        method: 'POST',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh weekly career plan.');
    } finally {
      setGeneratingWeekly(false);
    }
  };

  const handleToggleWeeklyItem = async (itemId: string) => {
    try {
      const res = await apiFetch<{ twin: StudentTwin }>('/api/weekly-plan/toggle-item', {
        method: 'POST',
        body: JSON.stringify({ itemId }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update weekly action item.');
    }
  };

  return (
    <div className="space-y-6">
      {!twin.onboarded && (
        <div className="p-4 sm:p-5 rounded-xl bg-cyan-950/30 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-cyan-300">
              Personalize Your Career Digital Twin
            </div>
            <p className="text-xs text-slate-300">
              Add your degree, current skills, and study hours so all 10 AI agents tailor roadmaps, challenges, and job matches to your background.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('onboarding')}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Complete Profile Setup
          </button>
        </div>
      )}

      {/* Welcome & Digital Twin Hero Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-cyan-400">
                Career Digital Twin · {twin.experienceLevel}
              </p>
              <h2 className="text-2xl font-bold text-slate-100">
                Welcome, {twin.name}
              </h2>
              <p className="text-sm text-slate-400">
                {twin.degree || twin.education || 'Career Profile'} · {twin.year} · Targeting{' '}
                <span className="text-slate-100 font-medium">{twin.careerGoal}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActivePage('alerts')}
                className="px-3.5 py-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-medium text-cyan-200 transition-colors whitespace-nowrap flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{unreadAlertsCount} Alerts</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('settings')}
                className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Edit Profile
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-800/80">
            <div>
              <div className="text-xs text-slate-400">Tracked Skills</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {twin.skills.length}
              </div>
              <div className="text-[11px] text-slate-400">
                {twin.skills.filter((s) => s.source !== 'Self-Reported').length} verified
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Challenges Passed</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {twin.challengeHistory.filter((c) => c.passed).length}
              </div>
              <div className="text-[11px] text-slate-400">
                {twin.challengeHistory.length} total attempts
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Evaluated Projects</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {evaluatedProjects.length}
              </div>
              <div className="text-[11px] text-slate-400">
                {twin.projects.length} in Project Lab
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Tracked Roles</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                {twin.applications.length}
              </div>
              <div className="text-[11px] text-slate-400">
                {twin.applications.filter((a) => a.status !== 'Saved').length} applied
              </div>
            </div>
          </div>
        </div>

        {/* Explainable Readiness Engine Card */}
        <div className="lg:col-span-4 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col items-center justify-between gap-4">
          <div className="flex flex-col items-center gap-1.5">
            <ReadinessRadialGauge score={twin.readiness.overallScore} />
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              Prev {twin.readiness.previousScore}/100 ·{' '}
              <span className={twin.readiness.delta >= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                {twin.readiness.delta >= 0 ? `+${twin.readiness.delta}` : twin.readiness.delta} pts
              </span>
            </div>
          </div>

          <div className="w-full pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Skills &amp; Assessments</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {twin.readiness.skillCoverageComponent}% / {twin.readiness.assessmentComponent}%
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Projects &amp; Learning</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {twin.readiness.projectComponent}% / {twin.readiness.learningComponent}%
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Interviews, Resume, Portfolio</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {twin.readiness.interviewComponent}% / {twin.readiness.resumeComponent}% /{' '}
                {twin.readiness.portfolioComponent}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Explainable Readiness Reason + Strengths / Weaknesses / Actions */}
      <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="space-y-1.5">
          <div className="font-semibold text-cyan-300">Readiness Score Explanation</div>
          <p className="text-slate-300 leading-relaxed">{twin.readiness.changeReason}</p>
          <p className="text-[11px] text-slate-400">{twin.readiness.disclaimer}</p>
        </div>
        <div className="space-y-1.5">
          <div className="font-semibold text-emerald-400">Readiness Strengths</div>
          <ul className="space-y-1 text-slate-300">
            {twin.readiness.strengths.map((s) => (
              <li key={s}>· {s}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-1.5">
          <div className="font-semibold text-amber-300">Priority Gaps &amp; Actions</div>
          <ul className="space-y-1 text-slate-300">
            {twin.readiness.recommendedActions.slice(0, 3).map((a) => (
              <li key={a}>· {a}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Central Agent Recommended Next Best Action */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-indigo-950/60 via-[#0E1525] to-cyan-950/40 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
            <Bot className="w-4 h-4" />
            <span>
              Central Career Intelligence Agent · Next Best Action ({twin.nextBestAction.priority})
            </span>
          </div>
          <h3 className="text-lg font-semibold text-slate-100">{twin.nextBestAction.title}</h3>
          <p className="text-sm text-slate-300 max-w-2xl">{twin.nextBestAction.rationale}</p>
        </div>
        <button
          type="button"
          onClick={() => setActivePage(twin.nextBestAction.targetPage)}
          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <span>{twin.nextBestAction.ctaLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekly Career Action Plan (Agent 10) */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-cyan-400">
              {twin.weeklyActionPlan?.weekLabel || 'AI Career Agent · Weekly Action Plan'}
            </div>
            <h3 className="text-base font-semibold text-slate-100 mt-0.5">
              Personalized Weekly Career Action Plan
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {twin.weeklyActionPlan?.focusSummary ||
                'Connects learning, Project Lab builds, hackathons, and interview prep for this week.'}
            </p>
          </div>
          <button
            type="button"
            disabled={generatingWeekly}
            onClick={handleGenerateWeeklyPlan}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            {generatingWeekly ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>{twin.weeklyActionPlan ? 'Refresh Weekly Plan' : 'Generate Weekly Plan'}</span>
          </button>
        </div>

        {twin.weeklyActionPlan && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {twin.weeklyActionPlan.items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/90 flex items-start justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => void handleToggleWeeklyItem(item.id)}
                  aria-pressed={item.completed}
                  className="flex items-start gap-2.5 text-left min-w-0"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-medium ${
                        item.completed ? 'line-through text-slate-400' : 'text-slate-100'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {item.category} · {item.durationLabel}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage(item.targetPage)}
                  className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 shrink-0"
                >
                  Open →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Middle Analytical Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-100">Skill Twin Breakdown</h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('assessment')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Assess Skills
            </button>
          </div>
          <SkillProgressBars skills={twin.skills} maxItems={6} />
        </div>

        <div className="lg:col-span-4 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-slate-100">Learning Roadmap</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('roadmap')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Open Plan
              </button>
            </div>

            {twin.roadmap ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {twin.roadmap.targetRole} ({twin.roadmap.horizonDays}d)
                  </span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {completedTasks.length}/{totalTasks.length} tasks
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 rounded-full"
                    style={{
                      width: `${totalTasks.length > 0 ? Math.round((completedTasks.length / totalTasks.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-medium text-slate-400">Upcoming Study Tasks</div>
                  {nextRoadmapTasks.length > 0 ? (
                    nextRoadmapTasks.map((t) => (
                      <div
                        key={t.id}
                        className="py-2 border-b border-slate-800/60 last:border-0 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-200 truncate">{t.title}</span>
                        <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                          {t.durationHours}h
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-emerald-400">All roadmap tasks completed.</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center space-y-3">
                <p className="text-xs text-slate-400">
                  Generate a personalized 90-day roadmap tailored to your {twin.careerGoal} goal.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('roadmap')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100"
                >
                  Create Study Roadmap
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-100">Latest Challenge</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('passport')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Passport
              </button>
            </div>
            {latestChallenge ? (
              <div className="space-y-1 text-xs">
                <div className="font-medium text-slate-200">{latestChallenge.challengeTitle}</div>
                <div className="text-slate-400">
                  {latestChallenge.targetSkill} ·{' '}
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {latestChallenge.score}/100
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No challenges completed yet. Take an adaptive challenge in Level 3.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-slate-100">Resume &amp; ATS</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('resume')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Studio
              </button>
            </div>
            {twin.resumeProfile ? (
              <div className="space-y-1 text-xs">
                <div className="font-medium text-slate-200 font-mono tabular-nums">
                  ATS Score: {twin.resumeProfile.atsScore}/100
                </div>
                <div className="text-slate-400">
                  {twin.resumeProfile.extractedSkills.length} extracted skill(s) ·{' '}
                  {(twin.coverLetters ?? []).length} cover letter(s)
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Upload or build your resume to audit ATS keywords &amp; cover letters.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-slate-100">Portfolio Proof</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('portfolio')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                View
              </button>
            </div>
            {evaluatedProjects.length > 0 ? (
              <div className="text-xs text-slate-300 truncate">
                {evaluatedProjects[0].title} ({evaluatedProjects[0].aiFeedback?.score}/100)
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Evaluate a Project Lab build to populate your portfolio.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Weekly / Monthly Activity & Opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Progress Activity Analytics
              </h3>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#070B14] border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setAnalyticsTimeframe('weekly')}
                className={`px-2 py-1 rounded ${
                  analyticsTimeframe === 'weekly'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsTimeframe('monthly')}
                className={`px-2 py-1 rounded ${
                  analyticsTimeframe === 'monthly'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>
          <WeeklyMonthlyProgressChart events={twin.journeyLog} timeframe={analyticsTimeframe} />
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Matched Opportunities
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('opportunities')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Open Opportunity Hub
            </button>
          </div>
          {topOpportunities.length === 0 ? (
            <div className="py-5 text-xs text-slate-400 space-y-3">
              <p>
                No opportunities loaded yet. Scan live public boards or try Sample Demo Mode in Opportunity Hub.
              </p>
              <button
                type="button"
                onClick={() => setActivePage('opportunities')}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100"
              >
                Find Opportunities
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {topOpportunities.map(({ opp, pct }) => (
                <div
                  key={opp.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-200">{opp.title}</div>
                    <div className="text-slate-400">
                      {opp.organization} · {opp.opportunityType} · {opp.workMode}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-cyan-300 tabular-nums">{pct}% overlap</span>
                    <button
                      type="button"
                      onClick={() => setActivePage('opportunities')}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                    >
                      Analyze Fit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Journey Bar */}
      <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Compass className="w-4 h-4 text-cyan-400" />
          <span>Jump directly to any workspace module:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'discovery' as const, label: '1. Discovery' },
            { id: 'simulator' as const, label: '2. Simulator' },
            { id: 'assessment' as const, label: '3. Skills' },
            { id: 'project-lab' as const, label: '4. Project Lab' },
            { id: 'portfolio' as const, label: '5. Portfolio' },
            { id: 'resume' as const, label: 'Resume Studio' },
            { id: 'opportunities' as const, label: '6. Opportunities' },
            { id: 'agents' as const, label: 'Agent Centre' },
            { id: 'mentor' as const, label: '7. AI Mentor' },
          ].map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setActivePage(lvl.id)}
              className="px-3 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors flex items-center gap-1"
            >
              {lvl.id === 'agents' && <Cpu className="w-3 h-3 text-cyan-400" />}
              <span>{lvl.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
