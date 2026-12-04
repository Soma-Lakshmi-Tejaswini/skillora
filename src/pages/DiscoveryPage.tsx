import React, { useState } from 'react';
import { ArrowRight, BookOpen, Check, Compass, HelpCircle, Loader2, Map, Target } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type { EducationStage, StreamExplorerResult, StudentTwin } from '../types/skillora';

const SUBJECT_CHIPS = [
  'Mathematics',
  'Coding & CS',
  'Physics',
  'Biology',
  'Economics & Commerce',
  'Design & Arts',
];

export const DiscoveryPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();
  const [savingGoal, setSavingGoal] = useState<string | null>(null);
  const [stage, setStage] = useState<EducationStage>(twin?.educationStage || 'Class 10');
  const [subjects, setSubjects] = useState<string[]>(
    twin?.streamExplorerResult?.favoriteSubjects || ['Mathematics', 'Coding & CS']
  );
  const [aspiration, setAspiration] = useState(
    twin?.streamExplorerResult?.careerAspiration || twin?.careerGoal || ''
  );
  const [exploringStream, setExploringStream] = useState(false);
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

  const toggleSubject = (sub: string) => {
    setSubjects((prev) =>
      prev.includes(sub) ? (prev.length > 1 ? prev.filter((s) => s !== sub) : prev) : [...prev, sub]
    );
  };

  const handleExploreStreams = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setExploringStream(true);
      const res = await apiFetch<{ twin: StudentTwin; streamExplorer: StreamExplorerResult }>(
        '/api/agents/stream-explore',
        {
          method: 'POST',
          body: JSON.stringify({
            educationStage: stage,
            favoriteSubjects: subjects,
            careerAspiration: aspiration,
          }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not explore streams & degrees.');
    } finally {
      setExploringStream(false);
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
      {/* Class 10 & Intermediate Stream, Course & Degree Explorer */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-cyan-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Class 10 &amp; Intermediate Stream &amp; Degree Guidance</span>
            </div>
            <h3 className="text-lg font-bold text-slate-100">
              Explore Streams, Courses, Degrees &amp; Emerging Careers
            </h3>
            <p className="text-xs text-slate-400 max-w-2xl">
              Unsure what to pick after Class 10 or 12th? Select your education stage and favorite subjects to see matching streams (MPC, BiPC, MEC/CEC, Design), target degrees, and starter certifications.
            </p>
          </div>
        </div>

        <form onSubmit={handleExploreStreams} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-3 space-y-1.5">
            <label htmlFor="stream-stage" className="block text-xs font-medium text-slate-300">
              Current Stage
            </label>
            <select
              id="stream-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as EducationStage)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            >
              <option value="Class 10">Class 10</option>
              <option value="Intermediate (11th-12th)">Intermediate (11th-12th)</option>
              <option value="Undergraduate">Undergraduate</option>
              <option value="Graduate">Graduate</option>
            </select>
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">Favorite Subjects</span>
            <div className="flex flex-wrap gap-1.5">
              {SUBJECT_CHIPS.map((sub) => {
                const active = subjects.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSubject(sub)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label htmlFor="stream-asp" className="block text-xs font-medium text-slate-300">
              Curiosity / Goal
            </label>
            <input
              id="stream-asp"
              type="text"
              value={aspiration}
              onChange={(e) => setAspiration(e.target.value)}
              placeholder="e.g., AI, Medicine, Design"
              className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={exploringStream}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              {exploringStream ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>Explore Streams</span>
            </button>
          </div>
        </form>

        {twin.streamExplorerResult && (
          <div className="pt-4 border-t border-slate-800/80 space-y-4">
            <p className="text-xs text-slate-300">{twin.streamExplorerResult.guidanceNote}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {twin.streamExplorerResult.recommendations.map((opt) => (
                <div
                  key={opt.streamName}
                  className="p-4 rounded-lg bg-[#070B14] border border-slate-800/90 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-slate-100">{opt.streamName}</div>
                    <span className="font-mono text-cyan-300 tabular-nums shrink-0">{opt.fitScore}% fit</span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{opt.summary}</p>
                  <div>
                    <span className="font-semibold text-slate-200">Degrees: </span>
                    <span className="text-slate-400">{opt.targetDegrees.join(' · ')}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">Careers: </span>
                    <span className="text-slate-400">{opt.emergingCareers.join(' · ')}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">Starter Certs: </span>
                    <span className="text-slate-400">{opt.recommendedCertifications.join(' · ')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
