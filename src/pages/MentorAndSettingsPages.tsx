import React, { useState } from 'react';
import { Bot, Cpu, Database, Loader2, Scale, Send, UserCheck } from 'lucide-react';
import {
  JourneyLineChart,
  SkillProgressBars,
  WeeklyMonthlyProgressChart,
} from '../components/Charts';
import { useSkillora } from '../context/SkilloraContext';
import type { StudentTwin } from '../types/skillora';

const QUICK_MENTOR_PROMPTS = [
  'What should I learn next?',
  'Am I ready for an AI Engineer internship?',
  'Which skills am I missing?',
  'Which project should I build?',
  'How can I improve my resume?',
  'Which internships match my profile?',
];

export const MentorPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState } = useSkillora();

  const [tab, setTab] = useState<'chat' | 'decision' | 'analytics'>('chat');
  const [analyticsTimeframe, setAnalyticsTimeframe] = useState<'weekly' | 'monthly'>('weekly');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [optionA, setOptionA] = useState('Focus 90 days on AI Engineer (PyTorch, RAG, FastAPI)');
  const [optionB, setOptionB] = useState('Focus 90 days on Backend Software Developer (Java, Spring, SQL)');
  const [decisionContext, setDecisionContext] = useState(
    'Maximizing internship eligibility based on my current skills'
  );
  const [deciding, setDeciding] = useState(false);
  const [decisionResult, setDecisionResult] = useState<{
    recommendation: string;
    comparison: Array<{ criterion: string; optionANote: string; optionBNote: string }>;
    tradeoffs: string[];
  } | null>({
    recommendation:
      'Option A (AI Engineer track) delivers faster internship readiness given your verified Python (82%), LLM Prompting (78%), and RAG Study Assistant project (86/100). Complete Docker containerization and vector retrieval in Project Lab while keeping SQL & REST API skills sharp as backend overlap.',
    comparison: [
      {
        criterion: 'Alignment with Current Digital Twin Skills',
        optionANote:
          'Leverages Python, Machine Learning, LLM Prompting, REST APIs, and your evaluated RAG project immediately.',
        optionBNote:
          'Transfers SQL and REST API logic, but requires learning Java & Spring Boot syntax from scratch.',
      },
      {
        criterion: 'Time to Internship Eligibility',
        optionANote:
          '~6–8 weeks at 14 hrs/week once Docker & Vector Databases milestones are completed.',
        optionBNote:
          '~10–14 weeks to build comparable Java/Spring capstone proof and pass backend coding rounds.',
      },
      {
        criterion: 'Portfolio & Interview Narrative',
        optionANote:
          'Tight, specialized story backed by NovaMind AI & StrataFlow interview readiness.',
        optionBNote:
          'Broader generalist pool, though splits focus away from your flagship AI projects.',
      },
    ],
    tradeoffs: [
      'Option A maximizes near-term interview conversion by compounding existing AI project evidence.',
      'Keep weekly SQL and clean API testing drills in your schedule so generalist backend internships remain accessible too.',
    ],
  });
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text) return;
    setError(null);
    if (!promptText) setInput('');
    try {
      setSending(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/agents/mentor', {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Career Mentor request failed.');
    } finally {
      setSending(false);
    }
  };

  const handleRunDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setDeciding(true);
      const res = await apiFetch<{
        analysis: {
          recommendation: string;
          comparison: Array<{ criterion: string; optionANote: string; optionBNote: string }>;
          tradeoffs: string[];
        };
      }>('/api/agents/decision-support', {
        method: 'POST',
        body: JSON.stringify({ optionA, optionB, decisionContext }),
      });
      setDecisionResult(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision support analysis failed.');
    } finally {
      setDeciding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Agent 10 · Central Career Intelligence Agent
          </p>
          <h2 className="text-xl font-bold text-slate-100">
            AI Career Mentor, Decision Support &amp; Analytics
          </h2>
          <p className="text-sm text-slate-400">
            Reads your live Digital Twin, assessments, projects, and journey history to advise next moves.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B14] border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              tab === 'chat' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Mentor Chat
          </button>
          <button
            type="button"
            onClick={() => setTab('decision')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              tab === 'decision'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Decision Support
          </button>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              tab === 'analytics'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Progress Analytics
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {tab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col gap-4">
            <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
              {twin.mentorHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 rounded-xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600/20 border border-indigo-500/30 ml-8 text-slate-100'
                      : 'bg-[#070B14] border border-slate-800 mr-4 text-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-medium text-slate-400 mb-1 flex items-center justify-between">
                    <span>{msg.role === 'user' ? twin.name : 'Central Career Mentor'}</span>
                    <span className="font-mono">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.recommendedActions && msg.recommendedActions.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-xs text-cyan-300 space-y-1">
                      <div className="font-semibold text-slate-300">Suggested Actions:</div>
                      {msg.recommendedActions.map((act) => (
                        <div key={act}>· {act}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {sending && (
                <div className="p-4 rounded-xl bg-[#070B14] border border-slate-800 mr-4 text-xs text-slate-400 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>Analyzing your Digital Twin and generating response...</span>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex gap-2 pt-2 border-t border-slate-800/80"
            >
              <input
                type="text"
                aria-label="Ask AI Career Mentor a question"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your readiness, next skill, portfolio, or internship eligibility..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                <Bot className="w-4 h-4" />
                <span>Quick Mentor Questions</span>
              </div>
              <div className="space-y-2">
                {QUICK_MENTOR_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(q)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 hover:border-indigo-500/40 text-xs text-slate-300 hover:text-white transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-2 text-xs">
              <div className="font-semibold text-slate-200">Live Digital Twin Memory</div>
              <div className="text-slate-400">Goal: {twin.careerGoal}</div>
              <div className="text-slate-400 font-mono tabular-nums">
                Readiness: {twin.readiness.overallScore}/100 (Δ{' '}
                {twin.readiness.delta >= 0 ? `+${twin.readiness.delta}` : twin.readiness.delta})
              </div>
              <div className="text-slate-400">
                Skills: {twin.skills.map((s) => s.name).join(', ') || 'None'}
              </div>
              <div className="text-slate-400">
                Projects: {twin.projects.length} · Challenges: {twin.challengeHistory.length} ·
                Interviews: {twin.interviewHistory.length}
              </div>
              <div className="text-slate-400">
                Resume ATS: {twin.resumeProfile ? `${twin.resumeProfile.atsScore}/100` : 'Not uploaded'} ·
                Applications: {twin.applications.length}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'decision' && (
        <div className="space-y-6">
          <form
            onSubmit={handleRunDecision}
            className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="dec-a" className="block text-xs font-medium text-slate-300">
                  Decision Option A
                </label>
                <input
                  id="dec-a"
                  type="text"
                  required
                  value={optionA}
                  onChange={(e) => setOptionA(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="dec-b" className="block text-xs font-medium text-slate-300">
                  Decision Option B
                </label>
                <input
                  id="dec-b"
                  type="text"
                  required
                  value={optionB}
                  onChange={(e) => setOptionB(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="dec-ctx" className="block text-xs font-medium text-slate-300">
                Decision Context / Priority
              </label>
              <input
                id="dec-ctx"
                type="text"
                value={decisionContext}
                onChange={(e) => setDecisionContext(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={deciding}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2"
            >
              {deciding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Evaluating Trade-offs...</span>
                </>
              ) : (
                <>
                  <Scale className="w-4 h-4" />
                  <span>Compare Options</span>
                </>
              )}
            </button>
          </form>

          {decisionResult && (
            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
              <div>
                <div className="text-xs text-cyan-400">Decision Recommendation</div>
                <p className="text-sm text-slate-100 mt-1 leading-relaxed">
                  {decisionResult.recommendation}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-4 font-medium">Criterion</th>
                      <th className="py-2 pr-4 font-medium">Option A</th>
                      <th className="py-2 font-medium">Option B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {decisionResult.comparison.map((row) => (
                      <tr key={row.criterion}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-200">
                          {row.criterion}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-300">{row.optionANote}</td>
                        <td className="py-2.5 text-slate-300">{row.optionBNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-xs text-slate-400 space-y-1">
                <div className="font-semibold text-slate-300">Key Trade-offs:</div>
                {decisionResult.tradeoffs.map((t) => (
                  <div key={t}>· {t}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
              <div className="text-xs text-slate-400">Readiness</div>
              <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums mt-1">
                {twin.readiness.overallScore}/100
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
              <div className="text-xs text-slate-400">Challenges Done</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
                {twin.challengeHistory.length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
              <div className="text-xs text-slate-400">Evaluated Projects</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
                {twin.projects.filter((p) => p.status === 'Evaluated').length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
              <div className="text-xs text-slate-400">Mock Interviews</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
                {twin.interviewHistory.length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
              <div className="text-xs text-slate-400">Applications</div>
              <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
                {twin.applications.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">
                  Weekly / Monthly Progress Activity
                </h3>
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

            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">Readiness Growth Over Time</h3>
              <JourneyLineChart events={twin.journeyLog} />
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100">Skill Proficiency Profile</h3>
            <SkillProgressBars skills={twin.skills} maxItems={12} />
          </div>
        </div>
      )}
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { twin, systemStatus, apiFetch, updateTwinState, refreshPeers, setActivePage } =
    useSkillora();

  const [name, setName] = useState(twin?.name || '');
  const [degree, setDegree] = useState(twin?.degree || '');
  const [year, setYear] = useState(twin?.year || '3rd Year');
  const [careerGoal, setCareerGoal] = useState(twin?.careerGoal || 'AI Engineer');
  const [preferredLocation, setPreferredLocation] = useState(twin?.preferredLocation || '');
  const [weeklyStudyHours, setWeeklyStudyHours] = useState(twin?.weeklyStudyHours || 12);
  const [openToCollaborate, setOpenToCollaborate] = useState(twin?.openToCollaborate ?? true);
  const [contactShareConsent, setContactShareConsent] = useState(
    twin?.contactShareConsent ?? false
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      setSaving(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          degree,
          education: degree,
          year,
          careerGoal,
          preferredLocation,
          weeklyStudyHours: Number(weeklyStudyHours),
          openToCollaborate,
          contactShareConsent,
        }),
      });
      updateTwinState(res.twin);
      await refreshPeers();
      setNotice('Profile settings saved to Digital Twin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-1">
        <p className="text-xs font-medium text-cyan-400">Account &amp; System Architecture</p>
        <h2 className="text-xl font-bold text-slate-100">Profile, Agents &amp; Persistence</h2>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <UserCheck className="w-4 h-4 text-indigo-400" />
            <span>Student Profile Settings</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="st-name" className="block text-xs font-medium text-slate-300">
                Name
              </label>
              <input
                id="st-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-deg" className="block text-xs font-medium text-slate-300">
                Degree
              </label>
              <input
                id="st-deg"
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-year" className="block text-xs font-medium text-slate-300">
                Academic Year
              </label>
              <input
                id="st-year"
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-goal" className="block text-xs font-medium text-slate-300">
                Career Goal
              </label>
              <input
                id="st-goal"
                type="text"
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-loc" className="block text-xs font-medium text-slate-300">
                Preferred Location
              </label>
              <input
                id="st-loc"
                type="text"
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="st-hrs" className="block text-xs font-medium text-slate-300">
                Weekly Hours
              </label>
              <input
                id="st-hrs"
                type="number"
                min={2}
                max={60}
                value={weeklyStudyHours}
                onChange={(e) => setWeeklyStudyHours(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 pt-1">
            <input
              type="checkbox"
              checked={openToCollaborate}
              onChange={(e) => setOpenToCollaborate(e.target.checked)}
              className="accent-indigo-500 rounded"
            />
            <span>List my profile in Peer Team Lab for hackathon &amp; project collaboration</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={contactShareConsent}
              onChange={(e) => setContactShareConsent(e.target.checked)}
              className="accent-indigo-500 rounded"
            />
            <span>Allow matched peers to view my contact email for team invitations</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Database className="w-4 h-4 text-cyan-400" />
            <span>Data Persistence &amp; Optional Supabase Setup</span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            Active Storage Mode:{' '}
            <span className="font-mono text-cyan-300">
              {systemStatus?.persistenceMode ?? 'local-persistent-store'}
            </span>
          </p>
          <p className="text-slate-400 leading-relaxed">
            Your Career Digital Twin, challenges, projects, and application tracking persist automatically in server-side storage across sessions. To connect a hosted Supabase project later:
          </p>
          <ol className="list-decimal list-inside space-y-1 text-slate-400">
            <li>Provision tables for profiles, skills, assessments, projects, and applications.</li>
            <li>Set SUPABASE_URL and SUPABASE_ANON_KEY in your environment secrets.</li>
            <li>Restart the server to switch persistence adapters cleanly.</li>
          </ol>
        </div>
      </div>

      {systemStatus?.agents && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Cpu className="w-4 h-4 text-indigo-400" />
              <span>10 Specialized AI Agents (Gemini AI Orchestration)</span>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('agents')}
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300"
            >
              Open Live Agent Centre →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {systemStatus.agents.map((ag) => (
              <div
                key={ag.id}
                className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    {ag.number}. {ag.name}
                  </span>
                  <span className="text-cyan-400">{ag.pillar}</span>
                </div>
                <p className="text-slate-400">{ag.responsibility}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
