import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  HelpCircle,
  Loader2,
  PlayCircle,
  RefreshCw,
  Send,
  Sparkles,
  Target,
} from 'lucide-react';
import { LearningLabSwitcher } from '../components/LearningLabSwitcher';
import { useSkillora } from '../context/SkilloraContext';
import type {
  LearningRoadmap,
  RoadmapPracticeSession,
  StudentTwin,
} from '../types/skillora';

type LearningSectionFilter = 'all' | 'path' | 'videos' | 'practice';

export const RoadmapPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [targetRole, setTargetRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [horizonDays, setHorizonDays] = useState(90);
  const [weeklyHours, setWeeklyHours] = useState(twin?.weeklyStudyHours || 14);
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [togglingVideoId, setTogglingVideoId] = useState<string | null>(null);
  const [sectionFilter, setSectionFilter] = useState<LearningSectionFilter>('all');

  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState(0);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceEvalLoading, setPracticeEvalLoading] = useState(false);
  const [practiceAnswer, setPracticeAnswer] = useState(
    twin?.roadmap?.practiceSession?.lastAnswer || ''
  );
  const [showHint, setShowHint] = useState(false);
  const [scheduleView, setScheduleView] = useState<'weekly' | 'daily'>('weekly');
  const [adaptOpen, setAdaptOpen] = useState(false);
  const [missedSummary, setMissedSummary] = useState(
    'Missed 2 study sessions this week and need a realistic rebalance for the remaining milestones'
  );
  const [adaptHours, setAdaptHours] = useState(twin?.weeklyStudyHours || 14);
  const [adapting, setAdapting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roadmap = twin?.roadmap ?? null;
  const currentPracticeId = roadmap?.practiceSession?.id ?? null;

  useEffect(() => {
    setPracticeAnswer(roadmap?.practiceSession?.lastAnswer || '');
    setShowHint(false);
  }, [currentPracticeId]);

  if (!twin) return null;

  const generateRoadmap = async (role = targetRole, days = horizonDays, hrs = weeklyHours) => {
    setError(null);
    try {
      setLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; roadmap: LearningRoadmap }>(
        '/api/agents/roadmap',
        {
          method: 'POST',
          body: JSON.stringify({ targetRole: role, horizonDays: days, weeklyHours: hrs }),
        }
      );
      updateTwinState(res.twin);
      setSelectedPhaseIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate learning roadmap.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await generateRoadmap();
  };

  const handleToggleTask = async (taskId: string) => {
    setError(null);
    try {
      setTogglingId(taskId);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/roadmap/toggle-task', {
        method: 'POST',
        body: JSON.stringify({ taskId }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update task.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleToggleVideo = async (videoId: string) => {
    setError(null);
    try {
      setTogglingVideoId(videoId);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/roadmap/toggle-video', {
        method: 'POST',
        body: JSON.stringify({ videoId }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update video status.');
    } finally {
      setTogglingVideoId(null);
    }
  };

  const handleGeneratePractice = async () => {
    if (!roadmap) return;
    setError(null);
    const chosenPhase = roadmap.milestones[selectedPhaseIdx] ?? roadmap.milestones[0];
    try {
      setPracticeLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; practiceSession: RoadmapPracticeSession }>(
        '/api/agents/roadmap/practice',
        {
          method: 'POST',
          body: JSON.stringify({
            phaseTitle: chosenPhase?.title || roadmap.targetRole,
            skillFocus: chosenPhase?.targetSkills[0] || roadmap.targetRole,
          }),
        }
      );
      updateTwinState(res.twin);
      setPracticeAnswer('');
      setShowHint(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate practice session.');
    } finally {
      setPracticeLoading(false);
    }
  };

  const handleEvaluatePractice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setPracticeEvalLoading(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/agents/roadmap/practice-evaluate', {
        method: 'POST',
        body: JSON.stringify({ submittedAnswer: practiceAnswer }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Practice evaluation failed.');
    } finally {
      setPracticeEvalLoading(false);
    }
  };

  const handleAdaptSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setAdapting(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/agents/roadmap/adapt', {
        method: 'POST',
        body: JSON.stringify({
          missedTasksNote: missedSummary,
          newWeeklyHours: adaptHours,
        }),
      });
      updateTwinState(res.twin);
      setAdaptOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not adapt study schedule.');
    } finally {
      setAdapting(false);
    }
  };

  const allTasks = roadmap ? roadmap.milestones.flatMap((m) => m.tasks) : [];
  const completedTasksCount = allTasks.filter((t) => t.completed).length;
  const videos = roadmap?.learningVideos ?? [];
  const watchedVideosCount = videos.filter((v) => v.watched).length;
  const practice = roadmap?.practiceSession ?? null;
  const practiceCompletedCount = practice?.completed ? 1 : 0;

  const totalTargets = allTasks.length + videos.length + (practice ? 1 : 0);
  const completedTargets = completedTasksCount + watchedVideosCount + practiceCompletedCount;
  const overallCompletionPct =
    totalTargets > 0 ? Math.round((completedTargets / totalTargets) * 100) : 0;

  const showPath = sectionFilter === 'all' || sectionFilter === 'path';
  const showVideos = sectionFilter === 'all' || sectionFilter === 'videos';
  const showPractice = sectionFilter === 'all' || sectionFilter === 'practice';

  return (
    <div className="space-y-6">
      <LearningLabSwitcher active="learning" />

      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-1">
        <p className="text-xs font-medium text-cyan-400">Agent 4 · Learning &amp; Study Strategy</p>
        <h2 className="text-xl font-bold text-slate-100">
          Learning Path, Roadmap Videos &amp; Practice Sessions
        </h2>
        <p className="text-sm text-slate-400 max-w-2xl">
          Follow your personalized learning path, watch roadmap-aligned videos, complete interactive practice sessions and assessments, and track overall target completion.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
      >
        <div className="space-y-1.5">
          <label htmlFor="rm-role" className="block text-xs font-medium text-slate-300">
            Target Career
          </label>
          <input
            id="rm-role"
            type="text"
            required
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="rm-days" className="block text-xs font-medium text-slate-300">
            Roadmap Horizon
          </label>
          <select
            id="rm-days"
            value={horizonDays}
            onChange={(e) => setHorizonDays(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value={30}>30-Day Sprint</option>
            <option value={60}>60-Day Track</option>
            <option value={90}>90-Day Comprehensive</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="rm-hrs" className="block text-xs font-medium text-slate-300">
            Weekly Study Hours
          </label>
          <input
            id="rm-hrs"
            type="number"
            min={3}
            max={50}
            value={weeklyHours}
            onChange={(e) => setWeeklyHours(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono tabular-nums"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Building Plan...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{roadmap ? 'Regenerate Roadmap' : 'Generate Roadmap'}</span>
            </>
          )}
        </button>
      </form>

      {!roadmap ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No Study Roadmap Active</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Generate your personalized roadmap above to unlock structured learning paths, curated study videos, practice sessions, and overall target tracking.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overall Target Completion */}
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-cyan-400">
                  Overall Target Completion · {roadmap.targetRole} ({roadmap.horizonDays} Days)
                </div>
                <p className="text-sm text-slate-200 mt-1">{roadmap.overview}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-3xl font-bold text-slate-100 tabular-nums">
                  {overallCompletionPct}%
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {completedTargets}/{totalTargets} targets completed
                </div>
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-300"
                style={{ width: `${overallCompletionPct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Learning Path Tasks</div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5 tabular-nums">
                    {completedTasksCount} / {allTasks.length} completed
                  </div>
                </div>
                <BookOpen className="w-4 h-4 text-indigo-400 shrink-0" />
              </div>

              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Learning Videos</div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5 tabular-nums">
                    {watchedVideosCount} / {videos.length} watched
                  </div>
                </div>
                <PlayCircle className="w-4 h-4 text-cyan-400 shrink-0" />
              </div>

              <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Practice &amp; Assessments</div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5 tabular-nums">
                    {practice?.lastScore !== undefined
                      ? `Practice ${practice.lastScore}/100`
                      : practice?.completed
                        ? 'Completed'
                        : 'Ready to practice'}{' '}
                    · {twin.challengeHistory.length} assessments
                  </div>
                </div>
                <Target className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
            </div>

            {roadmap.adaptiveNote && (
              <div className="p-3.5 rounded-lg bg-[#070B14] border border-indigo-500/30 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-indigo-300">Schedule Adaptation: </span>
                  {roadmap.adaptiveNote}
                </div>
                {roadmap.lastAdaptedAt && (
                  <span className="font-mono text-[11px] text-slate-400">
                    Adapted {new Date(roadmap.lastAdaptedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            )}

            {roadmap.recommendedNextTopics && roadmap.recommendedNextTopics.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-cyan-300">Recommended Next Topics: </span>
                  <span className="text-slate-300">
                    {roadmap.recommendedNextTopics.join(' · ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSectionFilter('practice')}
                  className="text-indigo-300 hover:text-indigo-200 font-medium"
                >
                  Practice Next Topic →
                </button>
              </div>
            )}
          </div>

          {/* Section Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Learning Modules' },
                { id: 'path', label: `Learning Path (${completedTasksCount}/${allTasks.length})` },
                { id: 'videos', label: `Learning Videos (${watchedVideosCount}/${videos.length})` },
                { id: 'practice', label: 'Practice & Assessments' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionFilter(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  sectionFilter === tab.id
                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                    : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Learning Path & Smart Schedule */}
          {showPath && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-4">
                {roadmap.milestones.map((ms) => (
                  <div
                    key={ms.id}
                    className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <div>
                        <span className="font-mono text-xs text-indigo-400">{ms.phase}</span>
                        <h3 className="text-base font-semibold text-slate-100">{ms.title}</h3>
                      </div>
                      <span className="text-xs text-slate-400">
                        Focus: {ms.targetSkills.join(' · ')}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-800/60">
                      {ms.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          disabled={togglingId === task.id}
                          onClick={() => handleToggleTask(task.id)}
                          className="w-full py-3 flex items-start justify-between gap-3 text-left hover:bg-slate-800/20 px-2 rounded-lg transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            {task.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <div
                                className={`text-sm font-medium ${
                                  task.completed ? 'line-through text-slate-400' : 'text-slate-100'
                                }`}
                              >
                                {task.title}
                              </div>
                              <div className="text-xs text-slate-400 mt-0.5">
                                Resource guide: {task.resourceHint}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-xs text-slate-400 shrink-0 tabular-nums">
                            {task.durationHours}h
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-4 space-y-4">
                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">
                      {scheduleView === 'weekly' ? 'Weekly Schedule' : 'Daily Study Targets'}
                    </h3>
                    <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#070B14] border border-slate-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setScheduleView('weekly')}
                        className={`px-2 py-1 rounded ${
                          scheduleView === 'weekly'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Weekly
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduleView('daily')}
                        className={`px-2 py-1 rounded ${
                          scheduleView === 'daily'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Daily
                      </button>
                    </div>
                  </div>

                  {scheduleView === 'weekly' ? (
                    <div className="divide-y divide-slate-800/70">
                      {roadmap.weeklySchedule.map((block) => (
                        <div key={block.day + block.focus} className="py-3 first:pt-0 last:pb-0 text-xs">
                          <div className="flex items-center justify-between font-semibold text-slate-200">
                            <span>{block.day}</span>
                            <span className="font-mono text-cyan-300 tabular-nums">
                              {block.hours}h · {block.activityType}
                            </span>
                          </div>
                          <p className="text-slate-400 mt-1">{block.focus}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80 flex items-center justify-between">
                        <span className="text-slate-400">Daily Target Pace</span>
                        <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                          {Math.max(0.5, Number((roadmap.weeklyHours / 6).toFixed(1)))} hrs/day
                        </span>
                      </div>
                      {allTasks
                        .filter((t) => !t.completed)
                        .slice(0, 4)
                        .map((task, idx) => (
                          <div
                            key={task.id}
                            className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-0.5"
                          >
                            <div className="font-mono text-[11px] text-indigo-300">
                              Day {idx + 1} · {task.durationHours}h
                            </div>
                            <div className="font-medium text-slate-200">{task.title}</div>
                          </div>
                        ))}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-800/80 space-y-3">
                    <button
                      type="button"
                      onClick={() => setAdaptOpen((v) => !v)}
                      className="w-full py-2 px-3 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-semibold text-indigo-200 transition-colors"
                    >
                      {adaptOpen ? 'Cancel Reschedule' : 'Missed Tasks? Adapt Schedule'}
                    </button>

                    {adaptOpen && (
                      <form onSubmit={handleAdaptSchedule} className="space-y-3 pt-1">
                        <div className="space-y-1">
                          <label htmlFor="adapt-note" className="block text-[11px] text-slate-400">
                            What happened or changed?
                          </label>
                          <textarea
                            id="adapt-note"
                            rows={2}
                            required
                            value={missedSummary}
                            onChange={(e) => setMissedSummary(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="adapt-hrs" className="block text-[11px] text-slate-400">
                            Updated Weekly Study Hours
                          </label>
                          <input
                            id="adapt-hrs"
                            type="number"
                            min={3}
                            max={50}
                            value={adaptHours}
                            onChange={(e) => setAdaptHours(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono tabular-nums"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={adapting}
                          className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          {adapting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Rebalancing...</span>
                            </>
                          ) : (
                            <span>Rebalance My Schedule</span>
                          )}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Learning Videos Aligned to Roadmap */}
          {showVideos && (
            <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                    <PlayCircle className="w-4 h-4 text-cyan-400" />
                    <span>Roadmap Learning Videos</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Curated video lessons mapped to your {roadmap.targetRole} phases. Mark videos as watched to advance your overall completion.
                  </p>
                </div>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {watchedVideosCount}/{videos.length} watched
                </span>
              </div>

              {videos.length === 0 ? (
                <div className="p-6 rounded-lg bg-[#070B14] border border-dashed border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-400">
                    Your previously saved roadmap does not include the new video playlist yet. Regenerate once to attach curated study videos and practice exercises.
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => generateRoadmap()}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh Roadmap with Videos</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {videos.map((video) => {
                    const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(video.searchQuery)}`;
                    return (
                      <div
                        key={video.id}
                        className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                          video.watched
                            ? 'bg-emerald-950/15 border-emerald-500/30'
                            : 'bg-[#070B14] border-slate-800/90'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="text-cyan-400 font-medium truncate">
                              {video.phaseTitle}
                            </span>
                            <span className="font-mono shrink-0 tabular-nums">
                              {video.durationLabel}
                            </span>
                          </div>
                          <h4 className="text-sm font-semibold text-slate-100">{video.title}</h4>
                          <p className="text-xs text-slate-400">
                            {video.channelOrPlatform} · Topic: {video.topic}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                          <a
                            href={youtubeSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                          >
                            <span>Watch Lesson</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            disabled={togglingVideoId === video.id}
                            onClick={() => handleToggleVideo(video.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                              video.watched
                                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            {video.watched ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Watched</span>
                              </>
                            ) : (
                              <>
                                <Circle className="w-3.5 h-3.5" />
                                <span>Mark Watched</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Practice Session & Assessments */}
          {showPractice && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Interactive Practice Session */}
              <div className="lg:col-span-7 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-100">
                      Roadmap Practice Session
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Pick a roadmap phase to generate a 10-minute hands-on drill and get instant AI grading.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-3 p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80">
                  <div className="flex-1 min-w-[200px] space-y-1">
                    <label htmlFor="prac-phase" className="block text-[11px] font-medium text-slate-400">
                      Select Roadmap Phase
                    </label>
                    <select
                      id="prac-phase"
                      value={selectedPhaseIdx}
                      onChange={(e) => setSelectedPhaseIdx(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-slate-100"
                    >
                      {roadmap.milestones.map((ms, idx) => (
                        <option key={ms.id} value={idx}>
                          {ms.phase}: {ms.title} ({ms.targetSkills[0] || roadmap.targetRole})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={practiceLoading}
                    onClick={handleGeneratePractice}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    {practiceLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Generating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{practice ? 'New Practice Exercise' : 'Start Practice Session'}</span>
                      </>
                    )}
                  </button>
                </div>

                {!practice ? (
                  <div className="p-6 rounded-lg bg-[#070B14] border border-dashed border-slate-800 text-xs text-slate-400 text-center">
                    Click &ldquo;Start Practice Session&rdquo; above to practice skills from your active learning path.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-cyan-400">
                          {practice.phaseTitle} · {practice.skillFocus}
                        </span>
                        {practice.completed && (
                          <span className="font-mono text-emerald-400">Completed</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {practice.prompt}
                      </p>

                      {practice.keyConcepts.length > 0 && (
                        <div className="text-xs text-slate-400 pt-1">
                          <span className="font-medium text-slate-300">Key concepts:</span>{' '}
                          {practice.keyConcepts.join(' · ')}
                        </div>
                      )}

                      <div>
                        <button
                          type="button"
                          onClick={() => setShowHint((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>{showHint ? 'Hide Hint' : 'Show Starter Hint'}</span>
                        </button>
                        {showHint && (
                          <p className="mt-2 p-2.5 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-slate-300">
                            {practice.starterHint}
                          </p>
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleEvaluatePractice} className="space-y-3">
                      <div className="space-y-1.5">
                        <label htmlFor="prac-ans" className="block text-xs font-medium text-slate-300">
                          Your Solution or Explanation
                        </label>
                        <textarea
                          id="prac-ans"
                          rows={4}
                          required
                          value={practiceAnswer}
                          onChange={(e) => setPracticeAnswer(e.target.value)}
                          placeholder="Write your code snippet, query, architecture steps, or reasoning here..."
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={practiceEvalLoading}
                          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
                        >
                          {practiceEvalLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Grading...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Submit &amp; Grade Practice</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>

                    {practice.lastFeedback && (
                      <div
                        className={`p-4 rounded-lg border space-y-1.5 ${
                          practice.lastPassed
                            ? 'bg-emerald-950/20 border-emerald-500/30'
                            : 'bg-amber-950/20 border-amber-500/30'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className={practice.lastPassed ? 'text-emerald-300' : 'text-amber-300'}>
                            {practice.lastPassed ? 'Practice Passed' : 'Practice Needs Refinement'}
                          </span>
                          <span className="font-mono text-slate-100 tabular-nums">
                            {practice.lastScore}/100
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {practice.lastFeedback}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Linked Assessments Summary */}
              <div className="lg:col-span-5 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-100">
                    Skill Assessments &amp; Challenges
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Verify your roadmap learning with adaptive technical assessments that update your Skill Passport.
                  </p>
                </div>

                {twin.skillGapReport && (
                  <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Latest Role Coverage</span>
                      <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                        {twin.skillGapReport.coveragePercent}%
                      </span>
                    </div>
                    <div className="text-slate-300">
                      Priority gaps:{' '}
                      {twin.skillGapReport.missingSkills
                        .slice(0, 3)
                        .map((s) => s.skill)
                        .join(', ') || 'None flagged'}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Recent Assessment Results ({twin.challengeHistory.length})
                  </div>
                  {twin.challengeHistory.length === 0 ? (
                    <div className="p-4 rounded-lg bg-[#070B14] border border-dashed border-slate-800 text-xs text-slate-400">
                      No formal skill assessments completed yet. Take a coding, technical, or problem-solving assessment to verify skills.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/70 rounded-lg bg-[#070B14] border border-slate-800 px-3.5">
                      {twin.challengeHistory.slice(0, 4).map((ch) => (
                        <div key={ch.challengeId + ch.evaluatedAt} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-200 truncate">
                              {ch.challengeTitle}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {ch.targetSkill} · {ch.category}
                            </div>
                          </div>
                          <span
                            className={`font-mono font-semibold shrink-0 tabular-nums ${
                              ch.passed ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {ch.score}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActivePage('assessment')}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Open Full Skill Assessments</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
