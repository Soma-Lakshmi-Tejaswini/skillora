import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  FileCode2,
  FlaskConical,
  FolderGit2,
  GitBranch,
  HelpCircle,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LearningLabSwitcher } from '../components/LearningLabSwitcher';
import { useSkillora } from '../context/SkilloraContext';
import type {
  ExperienceLevel,
  LabProject,
  ProjectDocBundle,
  ProjectGuideEntry,
  ProjectSuggestionItem,
  StudentTwin,
} from '../types/skillora';

const QUICK_GUIDE_PROMPTS = [
  'Explain the clean architecture and folder structure for this project',
  'Give me step-by-step guidance and starter code for my next milestone',
  'How should I test, measure quality, and present this project in my portfolio?',
];

export const ProjectLabPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const defaultInterestFocus =
    twin?.interests.join(', ') ||
    twin?.discoveryResult?.interestClusters.join(', ') ||
    twin?.careerGoal ||
    '';

  const [interestFocus, setInterestFocus] = useState(defaultInterestFocus);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [buildingSuggestionId, setBuildingSuggestionId] = useState<string | null>(null);

  const [level, setLevel] = useState<ExperienceLevel>(twin?.experienceLevel || 'Beginner');
  const [focusArea, setFocusArea] = useState(
    `${twin?.careerGoal || 'AI Engineer'} applied project`
  );
  const [genLoading, setGenLoading] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    twin?.projects[0]?.id ?? null
  );
  const [guideQuestion, setGuideQuestion] = useState('');
  const [guideLoading, setGuideLoading] = useState(false);

  const [submissionNotes, setSubmissionNotes] = useState('');
  const [submissionCode, setSubmissionCode] = useState('');
  const [evalLoading, setEvalLoading] = useState(false);

  // Manual custom project add & edit state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customTech, setCustomTech] = useState('Python, FastAPI, React');
  const [customObjectives, setCustomObjectives] = useState(
    'Design clean architecture\nImplement core feature end-to-end\nWrite automated tests and README documentation'
  );
  const [customLevel, setCustomLevel] = useState<ExperienceLevel>(
    twin?.experienceLevel || 'Intermediate'
  );
  const [customSaving, setCustomSaving] = useState(false);

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTech, setEditTech] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [docLoading, setDocLoading] = useState(false);
  const [copiedReadme, setCopiedReadme] = useState(false);

  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const activeProject =
    twin.projects.find((p) => p.id === selectedProjectId) ?? twin.projects[0] ?? null;

  const suggestions = twin.projectSuggestions ?? [];

  const handleSuggestProjects = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSuggestLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; suggestions: ProjectSuggestionItem[] }>(
        '/api/agents/project/suggestions',
        {
          method: 'POST',
          body: JSON.stringify({ interestFocus }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not suggest projects for your interests.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleBuildSuggestedProject = async (sug: ProjectSuggestionItem) => {
    setError(null);
    try {
      setBuildingSuggestionId(sug.id);
      const res = await apiFetch<{ twin: StudentTwin; project: LabProject }>(
        '/api/agents/project/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            level: sug.level,
            focusArea: `${sug.title} — ${sug.focusArea}`,
          }),
        }
      );
      updateTwinState(res.twin);
      setSelectedProjectId(res.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build suggested project.');
    } finally {
      setBuildingSuggestionId(null);
    }
  };

  const handleGenerateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setGenLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; project: LabProject }>(
        '/api/agents/project/generate',
        {
          method: 'POST',
          body: JSON.stringify({ level, focusArea }),
        }
      );
      updateTwinState(res.twin);
      setSelectedProjectId(res.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate project blueprint.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleToggleMilestone = async (projectId: string, milestoneId: string) => {
    try {
      const res = await apiFetch<{ twin: StudentTwin }>(
        `/api/projects/${projectId}/toggle-milestone`,
        {
          method: 'POST',
          body: JSON.stringify({ milestoneId }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update milestone.');
    }
  };

  const requestProjectHelp = async (questionText: string) => {
    if (!activeProject || !questionText.trim()) return;
    setError(null);
    try {
      setGuideLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; guideEntry: ProjectGuideEntry }>(
        '/api/agents/project/guide',
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: activeProject.id,
            question: questionText.trim(),
          }),
        }
      );
      updateTwinState(res.twin);
      setGuideQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch project help.');
    } finally {
      setGuideLoading(false);
    }
  };

  const handleSubmitGuideQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestProjectHelp(guideQuestion);
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);
    try {
      setEvalLoading(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/agents/project/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProject.id,
          submissionNotes,
          submissionCodeOrRepo: submissionCode,
        }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Project evaluation failed.');
    } finally {
      setEvalLoading(false);
    }
  };

  const handleGenerateDocsAndOss = async () => {
    if (!activeProject) return;
    setError(null);
    try {
      setDocLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; docs: ProjectDocBundle }>(
        `/api/projects/${activeProject.id}/readme-opensource`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not generate GitHub README & open-source matches.'
      );
    } finally {
      setDocLoading(false);
    }
  };

  const handleCopyReadme = async (markdown: string) => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedReadme(true);
      setTimeout(() => setCopiedReadme(false), 1800);
    } catch {
      // Clipboard API fallback ignored in non-secure test context
    }
  };

  const handleAddCustomProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setCustomSaving(true);
      const res = await apiFetch<{ twin: StudentTwin; project: LabProject }>('/api/projects/custom', {
        method: 'POST',
        body: JSON.stringify({
          title: customTitle,
          level: customLevel,
          targetRole: twin.careerGoal,
          description: customDesc,
          technologies: customTech
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          objectives: customObjectives
            .split('\n')
            .map((o) => o.trim())
            .filter(Boolean),
        }),
      });
      updateTwinState(res.twin);
      setSelectedProjectId(res.project.id);
      setCustomTitle('');
      setCustomDesc('');
      setShowCustomForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add custom project.');
    } finally {
      setCustomSaving(false);
    }
  };

  const startEditingProject = (proj: LabProject) => {
    setEditingProjectId(proj.id);
    setEditTitle(proj.title);
    setEditDesc(proj.description);
    setEditTech(proj.technologies.join(', '));
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProjectId) return;
    setError(null);
    try {
      setEditSaving(true);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/projects/${editingProjectId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          technologies: editTech
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      updateTwinState(res.twin);
      setEditingProjectId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update project.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/projects/${projectId}`, {
        method: 'DELETE',
      });
      updateTwinState(res.twin);
      if (selectedProjectId === projectId) {
        setSelectedProjectId(res.twin.projects[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete project.');
    }
  };

  return (
    <div className="space-y-6">
      <LearningLabSwitcher active="project-lab" />

      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-1">
        <p className="text-xs font-medium text-cyan-400">
          Agents 4 &amp; 6 · Interest-Based Project Lab &amp; AI Build Guide
        </p>
        <h2 className="text-xl font-bold text-slate-100">
          Interest-Matched Projects &amp; Step-by-Step AI Guidance
        </h2>
        <p className="text-sm text-slate-400 max-w-2xl">
          Discover project ideas tailored to your personal interests, generate full build blueprints, ask the AI Project Guide whenever you get stuck, and evaluate builds for your Skill Passport.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Interest-Based Project Suggestions */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>Suggest Projects Based on Your Interests</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Uses your Digital Twin interests ({twin.interests.join(', ') || twin.careerGoal}) or any custom topics you want to explore.
            </p>
          </div>
        </div>

        <form onSubmit={handleSuggestProjects} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="Interest topics for project suggestions"
            value={interestFocus}
            onChange={(e) => setInterestFocus(e.target.value)}
            placeholder="Your interests (e.g., Healthcare AI, FinTech, Interactive Web Apps, Sustainability)"
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={suggestLoading}
            className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2 shrink-0"
          >
            {suggestLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Finding Ideas...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Suggest Projects for My Interests</span>
              </>
            )}
          </button>
        </form>

        {suggestions.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {suggestions.map((sug) => (
              <div
                key={sug.id}
                className="p-4 rounded-xl bg-[#070B14] border border-slate-800/90 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="text-cyan-400 font-medium">{sug.level}</span>
                    <span className="font-mono">{sug.estimatedDuration}</span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-100">{sug.title}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{sug.summary}</p>
                  <div className="text-[11px] text-slate-400">
                    <span className="text-slate-300 font-medium">Interests:</span>{' '}
                    {sug.matchedInterests.join(', ')}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    <span className="text-slate-300 font-medium">Stack:</span>{' '}
                    {sug.technologies.join(' · ')}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={buildingSuggestionId === sug.id}
                  onClick={() => handleBuildSuggestedProject(sug)}
                  className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  {buildingSuggestionId === sug.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Building Blueprint...</span>
                    </>
                  ) : (
                    <span>Start &amp; Guide This Project</span>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Project Generator Bar */}
      <form
        onSubmit={handleGenerateProject}
        className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-3 space-y-1.5">
          <label htmlFor="pl-level" className="block text-xs font-medium text-slate-300">
            Project Difficulty
          </label>
          <select
            id="pl-level"
            value={level}
            onChange={(e) => setLevel(e.target.value as ExperienceLevel)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        <div className="sm:col-span-6 space-y-1.5">
          <label htmlFor="pl-focus" className="block text-xs font-medium text-slate-300">
            Custom Project Domain / Focus
          </label>
          <input
            id="pl-focus"
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="e.g., Sentiment classification API with FastAPI & scikit-learn"
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={genLoading}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
          >
            {genLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate AI Project</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Manual Custom Project Creator */}
      <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-300">
            Already building your own project? Log it directly into Project Lab &amp; your Portfolio.
          </div>
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCustomForm ? 'Close Custom Project Form' : 'Add My Own Project'}</span>
          </button>
        </div>

        {showCustomForm && (
          <form onSubmit={handleAddCustomProject} className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-800/80">
            <div className="sm:col-span-8 space-y-1.5">
              <label htmlFor="cp-title" className="block text-xs font-medium text-slate-300">
                Project Title
              </label>
              <input
                id="cp-title"
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g., Campus Placement Readiness Tracker"
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="sm:col-span-4 space-y-1.5">
              <label htmlFor="cp-lvl" className="block text-xs font-medium text-slate-300">
                Difficulty Level
              </label>
              <select
                id="cp-lvl"
                value={customLevel}
                onChange={(e) => setCustomLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="sm:col-span-12 space-y-1.5">
              <label htmlFor="cp-desc" className="block text-xs font-medium text-slate-300">
                Project Description
              </label>
              <textarea
                id="cp-desc"
                rows={2}
                required
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Describe what the project solves and your architecture..."
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="sm:col-span-6 space-y-1.5">
              <label htmlFor="cp-tech" className="block text-xs font-medium text-slate-300">
                Technologies (comma-separated)
              </label>
              <input
                id="cp-tech"
                type="text"
                value={customTech}
                onChange={(e) => setCustomTech(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="sm:col-span-6 space-y-1.5">
              <label htmlFor="cp-obj" className="block text-xs font-medium text-slate-300">
                Key Objectives (one per line)
              </label>
              <textarea
                id="cp-obj"
                rows={2}
                value={customObjectives}
                onChange={(e) => setCustomObjectives(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>
            <div className="sm:col-span-12 flex justify-end">
              <button
                type="submit"
                disabled={customSaving}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white"
              >
                {customSaving ? 'Saving Project...' : 'Create Project in Lab'}
              </button>
            </div>
          </form>
        )}
      </div>

      {twin.projects.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
          <FlaskConical className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">Your Project Lab is Empty</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click &ldquo;Suggest Projects for My Interests&rdquo; or generate a custom project above to start building with step-by-step AI guidance.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Project List */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-400 px-1">
              Your Lab Projects ({twin.projects.length})
            </div>
            {twin.projects.map((proj) => {
              const selected = activeProject?.id === proj.id;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setSelectedProjectId(proj.id)}
                  className={`w-full p-4 rounded-xl text-left border transition-colors ${
                    selected
                      ? 'bg-indigo-500/10 border-indigo-500/40'
                      : 'bg-[#0E1525] border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span>
                      {proj.level} · {proj.status}
                    </span>
                    {proj.aiFeedback && (
                      <span className="font-mono text-emerald-400 tabular-nums">
                        {proj.aiFeedback.score}/100
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-slate-100">{proj.title}</div>
                </button>
              );
            })}
          </div>

          {/* Active Project Detail, Help Guide & Submission */}
          {activeProject && (
            <div className="lg:col-span-8 space-y-5">
              <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-cyan-400">
                      {activeProject.level} · {activeProject.targetRole}
                      {activeProject.isCustom ? ' · Custom Build' : ''}
                    </div>
                    <h3 className="text-lg font-bold text-slate-100">{activeProject.title}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeProject.addedToPortfolio && (
                      <button
                        type="button"
                        onClick={() => setActivePage('portfolio')}
                        className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                      >
                        <FolderGit2 className="w-3.5 h-3.5" />
                        <span>View in Portfolio →</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditingProject(activeProject)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-300 flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(activeProject.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 hover:bg-rose-950/40 text-xs text-rose-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {editingProjectId === activeProject.id ? (
                  <form onSubmit={handleSaveProjectEdit} className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-3">
                    <input
                      type="text"
                      required
                      aria-label="Edit project title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-slate-100"
                    />
                    <textarea
                      rows={3}
                      required
                      aria-label="Edit project description"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      aria-label="Edit project tech stack"
                      value={editTech}
                      onChange={(e) => setEditTech(e.target.value)}
                      placeholder="Comma-separated stack"
                      className="w-full px-3 py-2 rounded-lg bg-[#0E1525] border border-slate-800 text-xs text-slate-100"
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingProjectId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={editSaving}
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white"
                      >
                        {editSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {activeProject.description}
                  </p>
                )}

                {activeProject.objectives && activeProject.objectives.length > 0 && (
                  <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1.5 text-xs">
                    <div className="font-semibold text-cyan-300">Project Objectives</div>
                    <ul className="space-y-1 text-slate-300">
                      {activeProject.objectives.map((obj) => (
                        <li key={obj}>· {obj}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Tech Stack:</span>{' '}
                  {activeProject.technologies.join(' · ')}
                </div>

                <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Step-by-Step Build Milestones
                  </div>
                  {activeProject.milestones.map((ms) => (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() => handleToggleMilestone(activeProject.id, ms.id)}
                      className="w-full p-3 rounded-lg bg-[#070B14] border border-slate-800/80 hover:border-slate-700 text-left flex items-start gap-3 transition-colors"
                    >
                      {ms.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <div
                          className={`text-xs font-semibold ${
                            ms.completed ? 'line-through text-slate-400' : 'text-slate-100'
                          }`}
                        >
                          {ms.title}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{ms.guidance}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive AI Project Help & Build Guide */}
              <div className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/30 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-indigo-400" />
                    <span>AI Project Help &amp; Build Guide</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Get tailored step-by-step guidance, starter patterns, or troubleshooting help specifically for {activeProject.title}.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_GUIDE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={guideLoading}
                      onClick={() => requestProjectHelp(prompt)}
                      className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 hover:border-indigo-500/50 text-xs text-slate-300 hover:text-white transition-colors text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSubmitGuideQuestion} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    aria-label="Ask a build guide question"
                    value={guideQuestion}
                    onChange={(e) => setGuideQuestion(e.target.value)}
                    placeholder="Ask anything about building this project (e.g., How should I structure the API or database schema?)"
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={guideLoading || !guideQuestion.trim()}
                    className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {guideLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Guiding...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Get Build Guide</span>
                      </>
                    )}
                  </button>
                </form>

                {(activeProject.guideHistory ?? []).length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-slate-800/80">
                    {(activeProject.guideHistory ?? []).map((entry) => (
                      <div
                        key={entry.id}
                        className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2.5"
                      >
                        <div className="text-xs font-semibold text-indigo-300">
                          Q: {entry.question}
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{entry.guidance}</p>
                        {entry.stepsOrCode.length > 0 && (
                          <ol className="space-y-1.5 pt-1">
                            {entry.stepsOrCode.map((step, i) => (
                              <li
                                key={i}
                                className="text-xs text-slate-300 bg-[#0E1525] border border-slate-800/80 rounded-md px-3 py-2 font-mono whitespace-pre-wrap"
                              >
                                {i + 1}. {step}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submission Form */}
              <form
                onSubmit={handleSubmitProject}
                className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
              >
                <h4 className="text-sm font-semibold text-slate-100">
                  Submit Project Work for AI Feedback
                </h4>

                <div className="space-y-1.5">
                  <label htmlFor="sub-notes" className="block text-xs font-medium text-slate-300">
                    Architecture Summary &amp; What You Built
                  </label>
                  <textarea
                    id="sub-notes"
                    rows={3}
                    required
                    value={submissionNotes}
                    onChange={(e) => setSubmissionNotes(e.target.value)}
                    placeholder="Explain your implementation, dataset/model choices, API endpoints, and evaluation metrics..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sub-code" className="block text-xs font-medium text-slate-300">
                    Code Snippet or Repository Notes (Optional)
                  </label>
                  <textarea
                    id="sub-code"
                    rows={4}
                    value={submissionCode}
                    onChange={(e) => setSubmissionCode(e.target.value)}
                    placeholder="Paste key Python/TypeScript code or route implementation..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 font-mono text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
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
                        <span>Evaluating Project...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Evaluate &amp; Update Passport</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {activeProject.aiFeedback && (
                <div className="p-6 rounded-xl bg-[#0E1525] border border-emerald-500/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-emerald-400">
                        Agent 6 · Verified Project Evaluation
                      </div>
                      <h4 className="text-base font-bold text-slate-100">
                        Project Score &amp; Demonstrated Skills
                      </h4>
                    </div>
                    <span className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                      {activeProject.aiFeedback.score}/100
                    </span>
                  </div>

                  <div className="text-xs text-slate-300">
                    <span className="font-semibold text-slate-200">Skills Verified:</span>{' '}
                    {activeProject.aiFeedback.skillsDemonstrated.join(' · ')}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/70 text-xs">
                    <div>
                      <div className="font-semibold text-emerald-300 mb-1">Technical Strengths</div>
                      <ul className="space-y-1 text-slate-300">
                        {activeProject.aiFeedback.strengths.map((s) => (
                          <li key={s}>· {s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-300 mb-1">Next Refinements</div>
                      <ul className="space-y-1 text-slate-300">
                        {activeProject.aiFeedback.improvements.map((i) => (
                          <li key={i}>· {i}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* GitHub README Generator & Open-Source Contribution Finder */}
              {(() => {
                const docBundle = twin.projectDocs?.[activeProject.id];
                return (
                  <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-cyan-400 flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Portfolio Publishing &amp; Open-Source Bridge</span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-100">
                          GitHub README Generator &amp; Open-Source Contribution Finder
                        </h4>
                        <p className="text-xs text-slate-400">
                          Generate a recruiter-ready README.md for this build and discover beginner-friendly open-source repositories aligned to its stack.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={docLoading}
                        onClick={handleGenerateDocsAndOss}
                        className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {docLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {docBundle
                            ? 'Regenerate README & OSS Matches'
                            : 'Generate README & Open-Source Matches'}
                        </span>
                      </button>
                    </div>

                    {docBundle && (
                      <div className="space-y-4 pt-3 border-t border-slate-800/80">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-200">
                              Generated README.md
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyReadme(docBundle.readmeMarkdown)}
                              className="px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
                            >
                              {copiedReadme ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{copiedReadme ? 'Copied README' : 'Copy Markdown'}</span>
                            </button>
                          </div>
                          <pre className="p-4 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-200 font-mono whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed">
                            {docBundle.readmeMarkdown}
                          </pre>
                        </div>

                        {docBundle.openSourceMatches.length > 0 && (
                          <div className="space-y-2.5">
                            <div className="text-xs font-semibold text-cyan-300">
                              Recommended Open-Source Repositories to Contribute Next
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              {docBundle.openSourceMatches.map((repo) => {
                                const searchUrl = `https://github.com/search?q=${encodeURIComponent(repo.repoName.split(' ')[0])}`;
                                return (
                                  <div
                                    key={repo.repoName}
                                    className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2 flex flex-col justify-between"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-100 font-mono truncate">
                                          {repo.repoName}
                                        </span>
                                      </div>
                                      <div className="text-[11px] font-medium text-emerald-300">
                                        {repo.focusArea}
                                      </div>
                                      <p className="text-xs text-slate-400 leading-relaxed">
                                        {repo.whyItFits}
                                      </p>
                                      <div className="text-[11px] text-indigo-300">
                                        Starter task: {repo.starterTask}
                                      </div>
                                    </div>
                                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                                      <span className="text-slate-400 truncate">
                                        {repo.techStack.slice(0, 3).join(' · ')}
                                      </span>
                                      <a
                                        href={searchUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 shrink-0"
                                      >
                                        <span>Explore</span>
                                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                      </a>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
