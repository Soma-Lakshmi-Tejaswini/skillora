import React, { useState } from 'react';
import { ArrowRight, Check, Compass, HelpCircle, Map, Target } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type { StudentTwin } from '../types/skillora';

export const DiscoveryPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();
  const [savingGoal, setSavingGoal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const discovery = twin.discoveryResult;

  const handleSelectRole = async (role: string, openRoadmap = false) => {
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
      setError(err instanceof Error ? err.message : 'Could not update target career goal.');
    } finally {
      setSavingGoal(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Pillar 1 · Career Discovery Intelligence
          </p>
          <h2 className="text-xl font-bold text-slate-100">
            Where Are You in Your Career Direction?
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Choose the discovery mode that matches where you stand right now. Both paths analyze your real strengths and connect directly to your Digital Twin and roadmaps.
          </p>
        </div>
        <div className="text-xs text-slate-400">
          Active Target Goal: <span className="font-semibold text-slate-100">{twin.careerGoal}</span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Two Navigable Discovery Mode Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0E1525] border border-cyan-500/30 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-cyan-400">Guided Interactive Discovery</div>
              <h3 className="text-lg font-bold text-slate-100">
                Not sure which career suits you yet?
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Open an interactive AI session where Skillora asks thoughtful questions one by one, understands your real interests from your answers, and suggests tailored career paths with starter roadmaps.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('discovery-stuck')}
            className="w-full py-3 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-sm font-semibold text-white transition-colors flex items-center justify-between"
          >
            <span>Stuck in?</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/30 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Target className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-indigo-400">Role-Interest Assessment</div>
              <h3 className="text-lg font-bold text-slate-100">
                Already have roles in mind to evaluate?
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Select the roles you are interested in and complete our structured discovery assessment. Gemini AI analyzes your alignment across those roles and highlights your strongest career paths.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('discovery-clear')}
            className="w-full py-3 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white transition-colors flex items-center justify-between"
          >
            <span>Clear</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Latest Saved Discovery Summary */}
      {discovery && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-cyan-400 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>Saved Discovery Snapshot · {discovery.personalityArchetype}</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Generated {new Date(discovery.completedAt).toLocaleDateString()}
                {discovery.selectedRolesAnalyzed && discovery.selectedRolesAnalyzed.length > 0
                  ? ` · Evaluated: ${discovery.selectedRolesAnalyzed.join(', ')}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('simulator')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Compare in Future Simulator →
            </button>
          </div>

          {discovery.resumeInsights && (
            <p className="text-xs text-slate-300 leading-relaxed pt-2 border-t border-slate-800/70">
              {discovery.resumeInsights}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {discovery.recommendations.map((rec) => {
              const isCurrentGoal = twin.careerGoal.toLowerCase() === rec.role.toLowerCase();
              return (
                <div
                  key={rec.role}
                  className="p-4 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-slate-100">{rec.role}</div>
                      <div className="font-mono text-xs text-cyan-300 tabular-nums">
                        {rec.matchScore}% match
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSelectRole(rec.role, false)}
                        disabled={isCurrentGoal || savingGoal === rec.role}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 ${
                          isCurrentGoal
                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                            : 'border border-slate-700 hover:border-slate-500 text-slate-200'
                        }`}
                      >
                        {isCurrentGoal ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Target</span>
                          </>
                        ) : (
                          <span>Set Goal</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectRole(rec.role, true)}
                        className="px-2.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1"
                      >
                        <Map className="w-3 h-3" />
                        <span>Roadmap</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400">{rec.fitSummary}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
