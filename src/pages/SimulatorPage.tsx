import React, { useState } from 'react';
import { AlertTriangle, GitCompare, Loader2 } from 'lucide-react';
import { SimulationComparisonChart } from '../components/Charts';
import { useSkillora } from '../context/SkilloraContext';
import type { SimulationResult, StudentTwin } from '../types/skillora';

const AVAILABLE_CAREERS = [
  'AI Engineer',
  'Software Developer',
  'Data Scientist',
  'Data Analyst',
  'Cloud Engineer',
  'Cybersecurity Analyst',
  'UI/UX Designer',
];

export const SimulatorPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [selectedCareers, setSelectedCareers] = useState<string[]>(() => {
    const goal = twin?.careerGoal || 'AI Engineer';
    const others = AVAILABLE_CAREERS.filter((c) => c !== goal).slice(0, 2);
    return [goal, ...others];
  });
  const [weeklyHours, setWeeklyHours] = useState<number>(twin?.weeklyStudyHours || 14);
  const [whatIfFocus, setWhatIfFocus] = useState(
    'Prioritize hands-on Python & ML project builds alongside weekly skill challenges'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const toggleCareer = (career: string) => {
    setSelectedCareers((prev) => {
      if (prev.includes(career)) {
        return prev.length > 1 ? prev.filter((c) => c !== career) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), career];
      }
      return [...prev, career];
    });
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; simulation: SimulationResult }>(
        '/api/agents/simulate',
        {
          method: 'POST',
          body: JSON.stringify({
            careersToCompare: selectedCareers,
            weeklyHours,
            whatIfFocus,
          }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  const sim = twin.simulationResult;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-1">
        <p className="text-xs font-medium text-cyan-400">Agent 2 · Career Simulation Agent</p>
        <h2 className="text-xl font-bold text-slate-100">
          AI Career Future &amp; What-If Simulator
        </h2>
        <p className="text-sm text-slate-400 max-w-2xl">
          Compare up to three career trajectories side-by-side and test how changing weekly study hours or focus shifts your timeline, required milestones, and trade-offs.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleRunSimulation}
        className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-200">
              Select up to 3 Career Paths to Compare
            </label>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {selectedCareers.length}/3 selected
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_CAREERS.map((career) => {
              const active = selectedCareers.includes(career);
              return (
                <button
                  key={career}
                  type="button"
                  onClick={() => toggleCareer(career)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[#070B14] border border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {career}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
          <div className="md:col-span-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sim-hours" className="font-medium text-slate-300">
                What-If Weekly Study Hours
              </label>
              <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                {weeklyHours} hrs/week
              </span>
            </div>
            <input
              id="sim-hours"
              type="range"
              min={4}
              max={35}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label htmlFor="sim-focus" className="block text-xs font-medium text-slate-300">
              What-If Learning Choice / Scenario
            </label>
            <input
              id="sim-focus"
              type="text"
              value={whatIfFocus}
              onChange={(e) => setWhatIfFocus(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Simulating...</span>
                </>
              ) : (
                <>
                  <GitCompare className="w-4 h-4" />
                  <span>Run Simulation</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {!sim ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
          <GitCompare className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No Career Simulation Run Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Choose career paths and adjust your weekly study commitment above to model milestones and readiness timelines.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Disclaimer Banner */}
          <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Exploratory Scenario Notice:</span> {sim.disclaimer}
            </div>
          </div>

          {/* Comparison Chart */}
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Simulated Time-to-Readiness Comparison ({sim.weeklyHoursAssumed} hrs/week)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{sim.scenarioSummary}</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('assessment')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                Check Skill Gaps Next →
              </button>
            </div>
            <SimulationComparisonChart paths={sim.paths} />
          </div>

          {/* Detailed Path Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {sim.paths.map((path) => (
              <div
                key={path.careerTitle}
                className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="pb-3 border-b border-slate-800/80">
                    <h4 className="text-base font-bold text-slate-100">{path.careerTitle}</h4>
                    <div className="text-xs text-cyan-400 font-mono tabular-nums mt-0.5">
                      ~{path.estimatedMonthsToReady} months · +{path.readinessDelta} projected pts
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="font-semibold text-slate-300">Required Skills</div>
                    <p className="text-slate-400">{path.requiredSkills.join(' · ')}</p>
                  </div>

                  {path.missingSkills && path.missingSkills.length > 0 && (
                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-rose-300">Your Missing Skills for Path</div>
                      <p className="text-slate-300">{path.missingSkills.join(' · ')}</p>
                    </div>
                  )}

                  {path.learningEffortBreakdown && (
                    <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80 text-xs space-y-1">
                      <div className="font-semibold text-indigo-300">Learning Effort Estimate</div>
                      <p className="text-slate-300 leading-relaxed">{path.learningEffortBreakdown}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">Pathway Milestones</div>
                    <div className="space-y-2.5 border-l border-slate-800 pl-3">
                      {path.milestones.map((ms) => (
                        <div key={ms.stage} className="text-xs space-y-0.5">
                          <div className="font-semibold text-indigo-300">
                            {ms.stage} · {ms.timeframe}
                          </div>
                          <div className="text-slate-200">{ms.focus}</div>
                          <div className="text-slate-400">{ms.outcome}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 pt-2 border-t border-slate-800/70 text-xs">
                    <div>
                      <div className="font-semibold text-emerald-400 mb-1">Opportunities</div>
                      <ul className="space-y-1 text-slate-300">
                        {path.opportunities.map((o) => (
                          <li key={o}>· {o}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-400 mb-1">Realistic Challenges</div>
                      <ul className="space-y-1 text-slate-300">
                        {path.challenges.map((c) => (
                          <li key={c}>· {c}</li>
                        ))}
                      </ul>
                    </div>
                    {path.alternativeCareers && path.alternativeCareers.length > 0 && (
                      <div>
                        <div className="font-semibold text-cyan-300 mb-1">Alternative Career Branches</div>
                        <p className="text-slate-300">{path.alternativeCareers.join(' · ')}</p>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/60">
                  {path.outlookNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
