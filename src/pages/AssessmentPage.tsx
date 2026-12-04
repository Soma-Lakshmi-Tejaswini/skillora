import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Play, Sparkles, Target } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type {
  ChallengeEvaluation,
  ChallengeItem,
  ExperienceLevel,
  SkillGapReport,
  StudentTwin,
} from '../types/skillora';

export const AssessmentPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [tab, setTab] = useState<'gap' | 'challenge'>('gap');
  const [targetRole, setTargetRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [gapLoading, setGapLoading] = useState(false);

  // Challenge state
  const [category, setCategory] = useState<ChallengeItem['category']>('Coding');
  const [targetSkill, setTargetSkill] = useState(twin?.skills[0]?.name || 'Python');
  const [difficulty, setDifficulty] = useState<ExperienceLevel>(
    twin?.experienceLevel || 'Beginner'
  );
  const [answer, setAnswer] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [latestEval, setLatestEval] = useState<ChallengeEvaluation | null>(
    twin?.challengeHistory[0] ?? null
  );
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const handleRunSkillGap = async () => {
    setError(null);
    try {
      setGapLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; skillGapReport: SkillGapReport }>(
        '/api/agents/skill-gap',
        {
          method: 'POST',
          body: JSON.stringify({ targetRole }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill gap prediction failed.');
    } finally {
      setGapLoading(false);
    }
  };

  const handleGenerateChallenge = async () => {
    setError(null);
    try {
      setGenLoading(true);
      setAnswer('');
      const res = await apiFetch<{ twin: StudentTwin; challenge: ChallengeItem }>(
        '/api/agents/challenge/generate',
        {
          method: 'POST',
          body: JSON.stringify({ category, targetSkill, difficulty }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate challenge.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setEvalLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; evaluation: ChallengeEvaluation }>(
        '/api/agents/challenge/evaluate',
        {
          method: 'POST',
          body: JSON.stringify({ submittedAnswer: answer }),
        }
      );
      updateTwinState(res.twin);
      setLatestEval(res.evaluation);
      setAnswer('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not evaluate challenge submission.');
    } finally {
      setEvalLoading(false);
    }
  };

  const gapReport = twin.skillGapReport;
  const activeChallenge = twin.activeChallenge;

  return (
    <div className="space-y-6">
      {/* Header + Segmented Tabs */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Agents 3, 5 &amp; 6 · Skill Intelligence &amp; Verification
          </p>
          <h2 className="text-xl font-bold text-slate-100">
            Skill Gap Predictor &amp; Adaptive Challenges
          </h2>
          <p className="text-sm text-slate-400">
            Compare your Digital Twin against target role expectations, then prove skills through AI-evaluated challenges.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B14] border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('gap')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'gap' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Skill Gap Predictor
          </button>
          <button
            type="button"
            onClick={() => setTab('challenge')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'challenge'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Adaptive Challenges
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {tab === 'gap' ? (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[220px] space-y-1.5">
              <label htmlFor="gap-role" className="block text-xs font-medium text-slate-300">
                Target Role for Skill Audit
              </label>
              <input
                id="gap-role"
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={handleRunSkillGap}
              disabled={gapLoading}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              {gapLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Gaps...</span>
                </>
              ) : (
                <>
                  <Target className="w-4 h-4" />
                  <span>Analyze Skill Gaps</span>
                </>
              )}
            </button>
          </div>

          {!gapReport ? (
            <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
              <Target className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-200">No Skill Gap Report Yet</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Click &ldquo;Analyze Skill Gaps&rdquo; to compare your current Digital Twin skills against {targetRole} requirements.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="text-xs text-cyan-400">
                    {gapReport.targetRole} · Role Coverage{' '}
                    <span className="font-mono font-bold tabular-nums">
                      {gapReport.coveragePercent}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-200">{gapReport.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('roadmap')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 whitespace-nowrap"
                >
                  Build Roadmap from Gaps →
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Missing Skills */}
                <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                  <h3 className="text-sm font-semibold text-rose-300">
                    Missing Skills ({gapReport.missingSkills.length})
                  </h3>
                  {gapReport.missingSkills.length === 0 ? (
                    <p className="text-xs text-slate-400">No critical missing skills identified.</p>
                  ) : (
                    <div className="divide-y divide-slate-800/70">
                      {gapReport.missingSkills.map((item) => (
                        <div key={item.skill} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-100">
                              {item.skill}
                            </span>
                            <span className="text-xs font-mono text-rose-300">
                              {item.priority} · Target {item.targetLevel}%
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{item.reason}</p>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-xs text-cyan-300">{item.recommendedAction}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setTargetSkill(item.skill);
                                setTab('challenge');
                              }}
                              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 shrink-0"
                            >
                              Practice →
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Weak & Strong Skills */}
                <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-amber-300">
                      Skills to Strengthen ({gapReport.weakSkills.length})
                    </h3>
                    {gapReport.weakSkills.length === 0 ? (
                      <p className="text-xs text-slate-400">No weak skills flagged.</p>
                    ) : (
                      <div className="divide-y divide-slate-800/70">
                        {gapReport.weakSkills.map((item) => (
                          <div key={item.skill} className="py-3 first:pt-0 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-100">{item.skill}</span>
                              <span className="font-mono text-amber-300 tabular-nums">
                                {item.currentLevel}% → {item.targetLevel}%
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">{item.recommendedAction}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-800/80 space-y-2">
                    <h3 className="text-sm font-semibold text-emerald-300">Strong Baseline Skills</h3>
                    <p className="text-xs text-slate-300">
                      {gapReport.strongSkills.length > 0
                        ? gapReport.strongSkills.join(' · ')
                        : 'Verify skills with challenges to promote them here.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Smart Gap-Driven Challenge Suggestion */}
          {(() => {
            const nextGap =
              twin.skillGapReport?.missingSkills[0]?.skill ||
              twin.skillGapReport?.weakSkills[0]?.skill ||
              twin.skills.find((s) => s.source === 'Self-Reported')?.name ||
              twin.careerGoal;
            return (
              <div className="p-4 rounded-xl bg-[#0E1525] border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-cyan-300">
                    Recommended Next Challenge for {twin.careerGoal} ({twin.experienceLevel})
                  </div>
                  <p className="text-slate-300">
                    Verify <span className="font-semibold text-slate-100">{nextGap}</span> to promote it from{' '}
                    Self-Reported to <span className="text-emerald-300 font-medium">AI-Assessed</span> in your Skill Passport (distinct from Project-Verified &amp; Official Certifications).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTargetSkill(nextGap);
                    setDifficulty(twin.experienceLevel);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 whitespace-nowrap"
                >
                  Load {nextGap} ({twin.experienceLevel})
                </button>
              </div>
            );
          })()}

          {/* Challenge Generator Controls */}
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div className="space-y-1.5">
              <label htmlFor="ch-cat" className="block text-xs font-medium text-slate-300">
                Challenge Category
              </label>
              <select
                id="ch-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ChallengeItem['category'])}
                className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              >
                <option value="Coding">Coding</option>
                <option value="Technical">Technical</option>
                <option value="Problem-Solving">Problem-Solving</option>
                <option value="Aptitude">Aptitude</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ch-skill" className="block text-xs font-medium text-slate-300">
                Target Skill
              </label>
              <input
                id="ch-skill"
                type="text"
                value={targetSkill}
                onChange={(e) => setTargetSkill(e.target.value)}
                placeholder="e.g., Python, SQL, Machine Learning"
                className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ch-diff" className="block text-xs font-medium text-slate-300">
                Difficulty
              </label>
              <select
                id="ch-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleGenerateChallenge}
              disabled={genLoading}
              className="py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
            >
              {genLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Challenge</span>
                </>
              )}
            </button>
          </div>

          {/* Active Challenge Workspace */}
          {activeChallenge && (
            <form
              onSubmit={handleEvaluateAnswer}
              className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/40 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-cyan-400">
                    {activeChallenge.category} · {activeChallenge.targetSkill} ·{' '}
                    {activeChallenge.difficulty}
                  </div>
                  <h3 className="text-base font-bold text-slate-100">{activeChallenge.title}</h3>
                </div>
              </div>

              <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed bg-[#070B14] p-4 rounded-lg border border-slate-800">
                {activeChallenge.prompt}
              </p>

              <div className="text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Hint:</span>{' '}
                {activeChallenge.starterHint}
              </div>

              <div className="text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Evaluated on:</span>{' '}
                {activeChallenge.evaluationCriteria.join(' · ')}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ch-answer" className="block text-xs font-medium text-slate-300">
                  Your Solution / Code / Reasoning
                </label>
                <textarea
                  id="ch-answer"
                  rows={7}
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your code, SQL query, or structured technical answer here..."
                  className="w-full px-3.5 py-3 rounded-lg bg-[#070B14] border border-slate-800 font-mono text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={evalLoading}
                  className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2"
                >
                  {evalLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Evaluating &amp; Updating Digital Twin...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Submit for AI Evaluation</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Latest Evaluation Feedback */}
          {latestEval && (
            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {latestEval.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-400" />
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      Evaluation: {latestEval.challengeTitle}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {latestEval.targetSkill} · {latestEval.passed ? 'Passed & Verified' : 'Needs Practice'} · Digital Twin +{latestEval.skillDelta} pts
                    </p>
                  </div>
                </div>
                <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                  {latestEval.score}/100
                </div>
              </div>

              <p className="text-sm text-slate-300">{latestEval.feedbackSummary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800/80 text-xs">
                <div>
                  <div className="font-semibold text-amber-300 mb-1.5">
                    Gaps &amp; Mistake Explanations
                  </div>
                  <ul className="space-y-1 text-slate-300">
                    {latestEval.mistakeExplanations.length > 0 ? (
                      latestEval.mistakeExplanations.map((m) => <li key={m}>· {m}</li>)
                    ) : (
                      <li>· No major mistakes detected.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-cyan-300 mb-1.5">Next Improvements</div>
                  <ul className="space-y-1 text-slate-300">
                    {latestEval.improvementSteps.map((s) => (
                      <li key={s}>· {s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Past Challenges Table */}
          {twin.challengeHistory.length > 0 && (
            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
              <h3 className="text-sm font-semibold text-slate-100">Completed Challenge Log</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-4 font-medium">Challenge</th>
                      <th className="py-2 pr-4 font-medium">Skill</th>
                      <th className="py-2 pr-4 font-medium">Level</th>
                      <th className="py-2 pr-4 font-medium text-right">Score</th>
                      <th className="py-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {twin.challengeHistory.map((item) => (
                      <tr key={item.challengeId + item.evaluatedAt}>
                        <td className="py-2.5 pr-4 font-medium text-slate-200">
                          {item.challengeTitle}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-400">{item.targetSkill}</td>
                        <td className="py-2.5 pr-4 text-slate-400">{item.difficulty}</td>
                        <td className="py-2.5 pr-4 text-right font-mono text-slate-200 tabular-nums">
                          {item.score}/100
                        </td>
                        <td className="py-2.5 text-right">
                          <span className={item.passed ? 'text-emerald-400' : 'text-amber-400'}>
                            {item.passed ? 'Verified' : 'Practice'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
