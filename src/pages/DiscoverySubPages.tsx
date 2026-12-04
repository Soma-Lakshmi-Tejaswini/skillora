import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Compass,
  HelpCircle,
  Loader2,
  Map,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type {
  CareerRecommendation,
  DiscoveryInteractiveResponse,
  DiscoveryQaTurn,
  DiscoveryResult,
  StudentTwin,
} from '../types/skillora';

const DiscoveryResultSection: React.FC<{
  discovery: DiscoveryResult;
  twin: StudentTwin;
  onSelectGoal: (role: string, openRoadmap?: boolean) => Promise<void>;
  savingGoal: string | null;
}> = ({ discovery, twin, onSelectGoal, savingGoal }) => {
  const { setActivePage } = useSkillora();

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs text-cyan-400">
              {discovery.mode === 'stuck-interactive'
                ? 'AI Interactive Interest Synthesis'
                : 'Role-Focused Discovery Profile'}
            </div>
            <h3 className="text-lg font-bold text-slate-100 mt-0.5">
              {discovery.personalityArchetype}
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Updated {new Date(discovery.completedAt).toLocaleDateString()}
          </span>
        </div>

        {discovery.resumeInsights && (
          <div className="p-4 rounded-lg bg-[#070B14] border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
            <span className="font-semibold text-cyan-300">What AI Understood: </span>
            {discovery.resumeInsights}
          </div>
        )}

        {discovery.interestClusters.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            {discovery.interestClusters.map((cluster) => (
              <span
                key={cluster}
                className="px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-indigo-200"
              >
                {cluster}
              </span>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-800/70 text-xs">
          <div>
            <div className="font-semibold text-emerald-400 mb-1.5">Identified Strengths</div>
            <ul className="space-y-1 text-slate-300">
              {discovery.strengths.map((s) => (
                <li key={s}>· {s}</li>
              ))}
            </ul>
          </div>
          {discovery.weaknesses && discovery.weaknesses.length > 0 && (
            <div>
              <div className="font-semibold text-rose-300 mb-1.5">Current Weaknesses</div>
              <ul className="space-y-1 text-slate-300">
                {discovery.weaknesses.map((w) => (
                  <li key={w}>· {w}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <div className="font-semibold text-amber-400 mb-1.5">Growth Opportunities</div>
            <ul className="space-y-1 text-slate-300">
              {discovery.growthAreas.map((g) => (
                <li key={g}>· {g}</li>
              ))}
            </ul>
          </div>
        </div>

        {(discovery.interestAptitudeAnalysis ||
          discovery.technicalAbilitySummary ||
          discovery.nonTechnicalAbilitySummary) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-800/70 text-xs">
            {discovery.interestAptitudeAnalysis && (
              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1">
                <div className="font-semibold text-cyan-300">Interest &amp; Aptitude Analysis</div>
                <p className="text-slate-300 leading-relaxed">
                  {discovery.interestAptitudeAnalysis}
                </p>
              </div>
            )}
            {discovery.technicalAbilitySummary && (
              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1">
                <div className="font-semibold text-indigo-300">Technical Ability Profile</div>
                <p className="text-slate-300 leading-relaxed">
                  {discovery.technicalAbilitySummary}
                </p>
              </div>
            )}
            {discovery.nonTechnicalAbilitySummary && (
              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1">
                <div className="font-semibold text-emerald-300">Non-Technical &amp; Soft Skills</div>
                <p className="text-slate-300 leading-relaxed">
                  {discovery.nonTechnicalAbilitySummary}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-100">
            Recommended Career Paths &amp; Starter Roadmaps
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('simulator')}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Compare Paths in Simulator →
          </button>
        </div>

        {discovery.recommendations.map((rec: CareerRecommendation) => {
          const isCurrentGoal = twin.careerGoal.toLowerCase() === rec.role.toLowerCase();
          return (
            <div
              key={rec.role}
              className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-3">
                    <h4 className="text-base font-bold text-slate-100">{rec.role}</h4>
                    <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                      {rec.matchScore}% match
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{rec.fitSummary}</p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectGoal(rec.role, false)}
                    disabled={isCurrentGoal || savingGoal === rec.role}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                      isCurrentGoal
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                        : 'border border-slate-700 hover:border-slate-500 text-slate-200'
                    }`}
                  >
                    {isCurrentGoal ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Active Target</span>
                      </>
                    ) : savingGoal === rec.role ? (
                      <span>Saving...</span>
                    ) : (
                      <span>Set Target Role</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectGoal(rec.role, true)}
                    disabled={savingGoal === rec.role}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Map className="w-3.5 h-3.5" />
                    <span>Open Full Roadmap</span>
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-300 space-y-1 pt-3 border-t border-slate-800/70">
                <div className="font-medium text-slate-400">Why this fits you:</div>
                {rec.whyRecommended.map((reason) => (
                  <div key={reason}>· {reason}</div>
                ))}
              </div>

              {rec.roadmapPhases && rec.roadmapPhases.length > 0 && (
                <div className="pt-3 border-t border-slate-800/70 space-y-2.5">
                  <div className="text-xs font-semibold text-cyan-300">
                    Career Path Roadmap Preview
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {rec.roadmapPhases.map((step) => (
                      <div
                        key={step.phase}
                        className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1 text-xs"
                      >
                        <div className="font-mono font-semibold text-indigo-300">{step.phase}</div>
                        <div className="font-medium text-slate-100">{step.focus}</div>
                        <div className="text-slate-400">{step.outcome}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-400">
                <span>Core skills: {rec.coreSkills.join(' · ')}</span>
                <span className="text-slate-400">{rec.entryOutlook}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// PAGE A: "Stuck in?" Interactive Guided AI Q&A Page
export const DiscoveryStuckPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [history, setHistory] = useState<DiscoveryQaTurn[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<DiscoveryInteractiveResponse | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [savingGoal, setSavingGoal] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<DiscoveryResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchNextQuestion = async (nextHistory: DiscoveryQaTurn[]) => {
    setError(null);
    try {
      setLoadingQuestion(true);
      const res = await apiFetch<DiscoveryInteractiveResponse>(
        '/api/agents/discovery/interactive-next',
        {
          method: 'POST',
          body: JSON.stringify({ history: nextHistory }),
        }
      );
      setCurrentQuestion(res);
      setHistory([
        ...nextHistory,
        { role: 'ai', content: res.question, quickOptions: res.quickOptions },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the next discovery question.');
    } finally {
      setLoadingQuestion(false);
    }
  };

  useEffect(() => {
    if (history.length === 0 && !currentQuestion && !completedResult) {
      void fetchNextQuestion([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!twin) return null;

  const userAnswersCount = history.filter((t) => t.role === 'user').length;

  const handleSynthesize = async (finalHistory: DiscoveryQaTurn[]) => {
    setError(null);
    try {
      setSynthesizing(true);
      const res = await apiFetch<{ twin: StudentTwin; discovery: DiscoveryResult }>(
        '/api/agents/discovery/interactive-complete',
        {
          method: 'POST',
          body: JSON.stringify({ history: finalHistory }),
        }
      );
      updateTwinState(res.twin);
      setCompletedResult(res.discovery);
      setCurrentQuestion(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not synthesize career paths.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleAnswer = async (textToSubmit?: string) => {
    const clean = (textToSubmit ?? answerInput).trim();
    if (!clean || loadingQuestion || synthesizing) return;
    setAnswerInput('');
    const nextHistory: DiscoveryQaTurn[] = [...history, { role: 'user', content: clean }];
    setHistory(nextHistory);

    const newAnswerCount = nextHistory.filter((t) => t.role === 'user').length;
    if (newAnswerCount >= 5) {
      await handleSynthesize(nextHistory);
    } else {
      await fetchNextQuestion(nextHistory);
    }
  };

  const handleRestart = () => {
    setHistory([]);
    setCurrentQuestion(null);
    setCompletedResult(null);
    setAnswerInput('');
    setError(null);
    void fetchNextQuestion([]);
  };

  const handleSelectGoal = async (role: string, openRoadmap = false) => {
    setError(null);
    try {
      setSavingGoal(role);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/profile', {
        method: 'PUT',
        body: JSON.stringify({ careerGoal: role }),
      });
      updateTwinState(res.twin);
      if (openRoadmap) {
        setActivePage('roadmap');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set target career.');
    } finally {
      setSavingGoal(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setActivePage('discovery')}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Career Discovery Options</span>
          </button>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <span>Interactive AI Career Discovery (Stuck In?)</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Answer a few interactive questions from Gemini AI. Based on your answers, Skillora understands what excites you and suggests matching career paths with starter roadmaps.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-slate-300 tabular-nums px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800">
            {completedResult
              ? 'Discovery Complete'
              : `Answered ${userAnswersCount}/5`}
          </span>
          <button
            type="button"
            onClick={handleRestart}
            disabled={loadingQuestion || synthesizing}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-300 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart Q&amp;A</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 flex items-center justify-between gap-3 text-xs text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() =>
              userAnswersCount >= 5 ? handleSynthesize(history) : fetchNextQuestion(history)
            }
            className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {!completedResult && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
          {/* Conversation Log */}
          {history.length > 0 && (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {history.map((turn, idx) => (
                <div
                  key={`${turn.role}-${idx}`}
                  className={`p-4 rounded-xl text-sm ${
                    turn.role === 'ai'
                      ? 'bg-[#070B14] border border-slate-800/90 text-slate-100'
                      : 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-100 ml-6 sm:ml-14'
                  }`}
                >
                  <div className="text-[11px] font-medium text-cyan-400 mb-1 flex items-center gap-1.5">
                    {turn.role === 'ai' ? (
                      <>
                        <Bot className="w-3.5 h-3.5" />
                        <span>Skillora AI Guide</span>
                      </>
                    ) : (
                      <span>Your Answer</span>
                    )}
                  </div>
                  <p className="leading-relaxed">{turn.content}</p>
                </div>
              ))}
            </div>
          )}

          {(loadingQuestion || synthesizing) && (
            <div className="p-5 rounded-xl bg-[#070B14] border border-slate-800 flex items-center gap-3 text-xs text-cyan-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                {synthesizing
                  ? 'Understanding your answers and building tailored career paths & roadmaps...'
                  : 'Preparing your next interactive question...'}
              </span>
            </div>
          )}

          {/* Active Quick Picks & Custom Reply */}
          {!loadingQuestion && !synthesizing && currentQuestion && (
            <div className="space-y-4 pt-3 border-t border-slate-800/80">
              {currentQuestion.quickOptions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-400">
                    Click a quick answer or type your own below:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentQuestion.quickOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAnswer(opt)}
                        className="text-left p-3.5 rounded-lg bg-[#070B14] border border-slate-800 hover:border-cyan-500/50 hover:bg-cyan-950/20 text-xs text-slate-200 transition-colors flex items-center justify-between gap-2"
                      >
                        <span>{opt}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAnswer();
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  aria-label="Your career discovery answer"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder="Or describe your thoughts in your own words..."
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={!answerInput.trim()}
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Answer</span>
                </button>
              </form>

              {userAnswersCount >= 2 && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    Answered {userAnswersCount} questions. You can continue up to 5 or generate results now.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSynthesize(history)}
                    className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Suggest Career Paths &amp; Roadmaps Now</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {completedResult && (
        <DiscoveryResultSection
          discovery={completedResult}
          twin={twin}
          onSelectGoal={handleSelectGoal}
          savingGoal={savingGoal}
        />
      )}
    </div>
  );
};

// PAGE B: "Clear" Role-Interest Discovery Assessment Page
const ROLE_OPTIONS = [
  'Software Developer',
  'AI Engineer',
  'Data Scientist',
  'Data Analyst',
  'Cloud Engineer',
  'Cybersecurity Analyst',
  'UI/UX Designer',
  'Full-Stack Developer',
  'DevOps / MLOps Engineer',
];

export const DiscoveryClearPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [interestedRoles, setInterestedRoles] = useState<string[]>(() =>
    twin?.careerGoal ? [twin.careerGoal] : ['Software Developer', 'AI Engineer']
  );
  const [customRole, setCustomRole] = useState('');
  const [roleMotivation, setRoleMotivation] = useState('');
  const [workStyle, setWorkStyle] = useState(
    'Building intelligent systems, analyzing data patterns, and shipping clean software'
  );
  const [problemPreference, setProblemPreference] = useState(
    'Practical engineering and analytical challenges with measurable outcomes'
  );
  const [teamPreference, setTeamPreference] = useState(
    'Small cross-functional engineering pods'
  );
  const [favoriteTopics, setFavoriteTopics] = useState(twin?.interests.join(', ') || '');
  const [resumeNotes, setResumeNotes] = useState(() => {
    if (!twin) return '';
    const parts: string[] = [];
    if (twin.education || twin.year) {
      parts.push(`${twin.year} ${twin.education}`.trim());
    }
    if (twin.skills.length > 0) {
      parts.push(`Skills: ${twin.skills.map((s) => s.name).join(', ')}`);
    }
    if (twin.projects.length > 0) {
      parts.push(`Projects: ${twin.projects.map((p) => p.title).join(', ')}`);
    }
    if (twin.resumeProfile?.rawText) {
      parts.push(`Resume Summary: ${twin.resumeProfile.rawText.slice(0, 320)}`);
    }
    return parts.join('. ');
  });

  const [loading, setLoading] = useState(false);
  const [savingGoal, setSavingGoal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const toggleRole = (role: string) => {
    setInterestedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const addCustomRole = () => {
    const clean = customRole.trim();
    if (!clean) return;
    if (!interestedRoles.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setInterestedRoles((prev) => [...prev, clean]);
    }
    setCustomRole('');
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (interestedRoles.length === 0) {
      setError('Select or add at least one role you are interested in.');
      return;
    }
    try {
      setLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; discovery: DiscoveryResult }>(
        '/api/agents/discovery',
        {
          method: 'POST',
          body: JSON.stringify({
            interestedRoles,
            roleMotivation,
            workStyle,
            problemPreference,
            teamPreference,
            favoriteTopics: favoriteTopics || interestedRoles.join(', '),
            resumeOrProjectNotes: resumeNotes,
          }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role discovery assessment failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectGoal = async (role: string, openRoadmap = false) => {
    setError(null);
    try {
      setSavingGoal(role);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/profile', {
        method: 'PUT',
        body: JSON.stringify({ careerGoal: role }),
      });
      updateTwinState(res.twin);
      if (openRoadmap) {
        setActivePage('roadmap');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update target role.');
    } finally {
      setSavingGoal(null);
    }
  };

  const discovery =
    twin.discoveryResult?.mode === 'clear-role-assessment'
      ? twin.discoveryResult
      : twin.discoveryResult;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setActivePage('discovery')}
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Career Discovery Options</span>
          </button>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-400" />
            <span>Role-Interest Discovery Assessment (Clear)</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Pick the roles you are interested in and complete the assessment below. Gemini AI evaluates your fit across those roles and reveals your best career paths and roadmaps.
          </p>
        </div>
        <div className="text-xs text-slate-400">
          Active Target: <span className="font-semibold text-slate-100">{twin.careerGoal}</span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5"
        >
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-200">
              1. Which roles are you interested in? (Select one or more)
            </label>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((role) => {
                const selected = interestedRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      selected
                        ? 'bg-indigo-600/20 border-indigo-400 text-indigo-200'
                        : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
              {interestedRoles
                .filter((r) => !ROLE_OPTIONS.includes(r))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleRole(custom)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 flex items-center gap-1"
                  >
                    <span>{custom}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                aria-label="Add a custom career role"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomRole();
                  }
                }}
                placeholder="Add another role (e.g., Product Engineer)"
                className="flex-1 px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={addCustomRole}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-motivation">
              2. What draws you toward these roles?
            </label>
            <textarea
              id="clr-motivation"
              rows={2}
              value={roleMotivation}
              onChange={(e) => setRoleMotivation(e.target.value)}
              placeholder="e.g., I enjoy building APIs, training ML models, or solving real user problems..."
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-work">
              3. Day-to-day technical work that energizes you most
            </label>
            <select
              id="clr-work"
              value={workStyle}
              onChange={(e) => setWorkStyle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            >
              <option value="Building intelligent systems, analyzing data patterns, and shipping clean software">
                Building intelligent AI models &amp; data-driven software
              </option>
              <option value="Designing scalable backend APIs, distributed systems, and reliable applications">
                Engineering scalable backend APIs &amp; applications
              </option>
              <option value="Extracting business insights from datasets, SQL queries, and visual dashboards">
                Investigating datasets, SQL &amp; statistical insights
              </option>
              <option value="Automating cloud infrastructure, containers, CI/CD pipelines, and reliability">
                Automating cloud infrastructure &amp; DevOps pipelines
              </option>
              <option value="Securing networks, auditing vulnerabilities, and defending systems">
                Defending systems, networks &amp; security auditing
              </option>
              <option value="Crafting intuitive user flows, wireframes, and human-centered interfaces">
                Designing intuitive product UX &amp; visual interfaces
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-prob">
              4. Preferred Problem-Solving Style
            </label>
            <input
              id="clr-prob"
              type="text"
              required
              value={problemPreference}
              onChange={(e) => setProblemPreference(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-team">
              5. Preferred Team Environment
            </label>
            <input
              id="clr-team"
              type="text"
              value={teamPreference}
              onChange={(e) => setTeamPreference(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-topics">
              6. Favorite Tools, Subjects &amp; Technologies
            </label>
            <input
              id="clr-topics"
              type="text"
              value={favoriteTopics}
              onChange={(e) => setFavoriteTopics(e.target.value)}
              placeholder="e.g., Python, React, SQL, System Design"
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="clr-resume">
              7. Background / Coursework / Past Projects (Optional)
            </label>
            <textarea
              id="clr-resume"
              rows={3}
              value={resumeNotes}
              onChange={(e) => setResumeNotes(e.target.value)}
              placeholder="Share coursework, GitHub projects, or internships..."
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Evaluating Roles &amp; Building Career Paths...</span>
              </>
            ) : (
              <>
                <Compass className="w-4 h-4" />
                <span>Analyze Roles &amp; Find Perfect Career Paths</span>
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7">
          {!discovery ? (
            <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
              <Compass className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-200">
                Complete the Role Assessment to See Your Best Career Paths
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Select the roles you are curious about on the left and submit your assessment. Skillora ranks each option, explains why it fits, and generates starter roadmaps.
              </p>
            </div>
          ) : (
            <DiscoveryResultSection
              discovery={discovery}
              twin={twin}
              onSelectGoal={handleSelectGoal}
              savingGoal={savingGoal}
            />
          )}
        </div>
      </div>
    </div>
  );
};
