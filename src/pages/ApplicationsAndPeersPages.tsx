import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import { sanitizeExternalUrl } from '../utils/url';
import type {
  ApplicationRecord,
  ApplicationStatus,
  ExperienceLevel,
  InterviewEvaluation,
  InterviewRoundType,
  OpportunityItem,
  StudentTwin,
  TeamFormationProposal,
} from '../types/skillora';

const STATUS_OPTIONS: ApplicationStatus[] = [
  'Saved',
  'Applied',
  'Assessment',
  'Interview',
  'Selected',
  'Rejected',
];

export const ApplicationTrackerPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Add application manually
  const [showAddForm, setShowAddForm] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mOrg, setMOrg] = useState('');
  const [mType, setMType] = useState<OpportunityItem['opportunityType']>('Internship');
  const [mStatus, setMStatus] = useState<ApplicationStatus>('Applied');
  const [mDeadline, setMDeadline] = useState('');
  const [mInterview, setMInterview] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mNotes, setMNotes] = useState('');
  const [addingManual, setAddingManual] = useState(false);

  // Edit notes/dates inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDeadline, setEditDeadline] = useState('');
  const [editInterview, setEditInterview] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const totalApps = twin.applications.length;
  const activeApps = twin.applications.filter(
    (a) => a.status !== 'Selected' && a.status !== 'Rejected'
  ).length;
  const upcomingInterviews = twin.applications.filter(
    (a) => a.status === 'Interview' || Boolean(a.interviewDate)
  ).length;
  const selectedApps = twin.applications.filter((a) => a.status === 'Selected').length;

  const filtered =
    statusFilter === 'All'
      ? twin.applications
      : twin.applications.filter((a) => a.status === statusFilter);

  const handleStatusChange = async (appId: string, status: ApplicationStatus) => {
    setError(null);
    try {
      setUpdatingId(appId);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setAddingManual(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/applications/manual', {
        method: 'POST',
        body: JSON.stringify({
          title: mTitle,
          organization: mOrg,
          opportunityType: mType,
          status: mStatus,
          deadlineDate: mDeadline || undefined,
          interviewDate: mInterview || undefined,
          sourceUrl: mUrl || undefined,
          notes: mNotes,
        }),
      });
      updateTwinState(res.twin);
      setMTitle('');
      setMOrg('');
      setMDeadline('');
      setMInterview('');
      setMUrl('');
      setMNotes('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add application.');
    } finally {
      setAddingManual(false);
    }
  };

  const openEditor = (app: ApplicationRecord) => {
    setEditingId(app.id);
    setEditDeadline(app.deadlineDate || '');
    setEditInterview(app.interviewDate || '');
    setEditNotes(app.notes || '');
  };

  const handleSaveDetails = async (appId: string) => {
    setError(null);
    try {
      setUpdatingId(appId);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          deadlineDate: editDeadline,
          interviewDate: editInterview,
          notes: editNotes,
        }),
      });
      updateTwinState(res.twin);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save application details.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteApp = async (appId: string) => {
    setError(null);
    try {
      setUpdatingId(appId);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/applications/${appId}`, {
        method: 'DELETE',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove application.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">Pipeline Management</p>
          <h2 className="text-xl font-bold text-slate-100">Application Tracker</h2>
          <p className="text-sm text-slate-400">
            Track opportunities across Saved, Applied, Assessment, Interview, Selected, and Rejected stages with deadlines and interview dates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Add Application Manually'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePage('opportunities')}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            Browse Opportunities
          </button>
        </div>
      </div>

      {/* Pipeline KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
          <div className="text-xs text-slate-400">Total Applications</div>
          <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums mt-1">
            {totalApps}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
          <div className="text-xs text-slate-400">Active Pipeline</div>
          <div className="font-mono text-2xl font-bold text-indigo-300 tabular-nums mt-1">
            {activeApps}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
          <div className="text-xs text-slate-400">Upcoming Interviews</div>
          <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums mt-1">
            {upcomingInterviews}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90">
          <div className="text-xs text-slate-400">Selected</div>
          <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums mt-1">
            {selectedApps}
          </div>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="p-6 rounded-xl bg-[#0E1525] border border-cyan-500/30 grid grid-cols-1 sm:grid-cols-12 gap-4"
        >
          <div className="sm:col-span-6 space-y-1">
            <label htmlFor="ma-title" className="block text-xs font-medium text-slate-300">
              Role Title
            </label>
            <input
              id="ma-title"
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="e.g., AI Engineering Intern"
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-6 space-y-1">
            <label htmlFor="ma-org" className="block text-xs font-medium text-slate-300">
              Company / Organization
            </label>
            <input
              id="ma-org"
              type="text"
              required
              value={mOrg}
              onChange={(e) => setMOrg(e.target.value)}
              placeholder="e.g., Acme Systems"
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="ma-type" className="block text-xs font-medium text-slate-300">
              Type
            </label>
            <select
              id="ma-type"
              value={mType}
              onChange={(e) => setMType(e.target.value as OpportunityItem['opportunityType'])}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            >
              <option value="Internship">Internship</option>
              <option value="Fresher Job">Fresher Job</option>
              <option value="Entry-Level Job">Entry-Level Job</option>
              <option value="Hackathon">Hackathon</option>
              <option value="Competition">Competition</option>
              <option value="Scholarship">Scholarship</option>
              <option value="Workshop">Workshop</option>
            </select>
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="ma-status" className="block text-xs font-medium text-slate-300">
              Initial Stage
            </label>
            <select
              id="ma-status"
              value={mStatus}
              onChange={(e) => setMStatus(e.target.value as ApplicationStatus)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="ma-dl" className="block text-xs font-medium text-slate-300">
              Deadline Date (Optional)
            </label>
            <input
              id="ma-dl"
              type="date"
              value={mDeadline}
              onChange={(e) => setMDeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="ma-int" className="block text-xs font-medium text-slate-300">
              Interview Date (Optional)
            </label>
            <input
              id="ma-int"
              type="date"
              value={mInterview}
              onChange={(e) => setMInterview(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-6 space-y-1">
            <label htmlFor="ma-url" className="block text-xs font-medium text-slate-300">
              Application Link (Optional)
            </label>
            <input
              id="ma-url"
              type="url"
              value={mUrl}
              onChange={(e) => setMUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-6 space-y-1">
            <label htmlFor="ma-notes" className="block text-xs font-medium text-slate-300">
              Notes (Referral, Round Details, Follow-up)
            </label>
            <input
              id="ma-notes"
              type="text"
              value={mNotes}
              onChange={(e) => setMNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <div className="sm:col-span-12 flex justify-end">
            <button
              type="submit"
              disabled={addingManual}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white"
            >
              {addingManual ? 'Saving...' : 'Add to Application Tracker'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-lg bg-[#0E1525] border border-slate-800 w-fit">
        {(['All', ...STATUS_OPTIONS] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === status
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-3">
          <CheckSquare className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">No Tracked Applications</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Save or apply to roles in the Job &amp; Internship Hub, or click &ldquo;Add Application Manually&rdquo; above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
            const isEditing = editingId === app.id;
            return (
              <div
                key={app.id}
                className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100">{app.title}</span>
                      {sanitizeExternalUrl(app.sourceUrl) && (
                        <a
                          href={sanitizeExternalUrl(app.sourceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:text-cyan-300"
                          aria-label={`Open posting for ${app.title}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {app.organization} · {app.opportunityType} ·{' '}
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {app.matchScore}% match
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Update status for ${app.title}`}
                      disabled={updatingId === app.id}
                      value={app.status}
                      onChange={(e) =>
                        handleStatusChange(app.id, e.target.value as ApplicationStatus)
                      }
                      className="px-2.5 py-1.5 rounded-md bg-[#070B14] border border-slate-700 text-xs text-slate-100"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : openEditor(app))}
                      className="px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-300"
                    >
                      {isEditing ? 'Close' : 'Dates & Notes'}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === app.id}
                      onClick={() => handleDeleteApp(app.id)}
                      className="p-1.5 rounded-md border border-rose-500/30 hover:bg-rose-950/40 text-rose-300"
                      aria-label={`Delete ${app.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                  <span>Updated: {new Date(app.updatedAt).toLocaleDateString()}</span>
                  {app.deadlineDate && (
                    <span className="text-amber-300">Deadline: {app.deadlineDate}</span>
                  )}
                  {app.interviewDate && (
                    <span className="text-cyan-300">Interview: {app.interviewDate}</span>
                  )}
                  {app.notes && <span className="text-slate-300">Notes: {app.notes}</span>}
                </div>

                {isEditing && (
                  <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                    <div className="sm:col-span-3 space-y-1">
                      <label htmlFor={`app-deadline-${app.id}`} className="text-slate-400 block">
                        Deadline Date
                      </label>
                      <input
                        id={`app-deadline-${app.id}`}
                        type="date"
                        aria-label="Application deadline date"
                        value={editDeadline}
                        onChange={(e) => setEditDeadline(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label htmlFor={`app-interview-${app.id}`} className="text-slate-400 block">
                        Interview Date
                      </label>
                      <input
                        id={`app-interview-${app.id}`}
                        type="date"
                        aria-label="Scheduled interview date"
                        value={editInterview}
                        onChange={(e) => setEditInterview(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <label htmlFor={`app-notes-${app.id}`} className="text-slate-400 block">
                        Notes
                      </label>
                      <input
                        id={`app-notes-${app.id}`}
                        type="text"
                        aria-label="Application notes"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-end">
                      <button
                        type="button"
                        onClick={() => handleSaveDetails(app.id)}
                        className="w-full py-1.5 px-3 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const MockInterviewPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState } = useSkillora();

  const [targetRole, setTargetRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [interviewType, setInterviewType] = useState<InterviewRoundType>('Technical');
  const [difficulty, setDifficulty] = useState<ExperienceLevel>(
    twin?.experienceLevel || 'Intermediate'
  );
  const [focusTopic, setFocusTopic] = useState('');

  // Multi-question sequential session tracking
  const [sessionId, setSessionId] = useState<string>(() => `sess_${Date.now()}`);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [askedQuestions, setAskedQuestions] = useState<string[]>([]);
  const [sessionEvals, setSessionEvals] = useState<InterviewEvaluation[]>([]);

  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [contextTip, setContextTip] = useState<string | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [voiceUsed, setVoiceUsed] = useState(false);
  const [listening, setListening] = useState(false);

  const [genLoading, setGenLoading] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [latestEval, setLatestEval] = useState<InterviewEvaluation | null>(
    twin?.interviewHistory[0] ?? null
  );
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  if (!twin) return null;

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) return;

    const recognition = new RecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        chunks.push(event.results[i][0].transcript);
      }
      const transcript = chunks.join(' ').trim();
      if (transcript) {
        setUserAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setVoiceUsed(true);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const fetchQuestion = async (nextQNum: number, prevQs: string[]) => {
    setError(null);
    try {
      setGenLoading(true);
      setUserAnswer('');
      setVoiceUsed(false);
      const res = await apiFetch<{ question: string; contextTip: string }>(
        '/api/agents/interview/question',
        {
          method: 'POST',
          body: JSON.stringify({
            targetRole,
            interviewType,
            difficulty,
            focusTopic,
            questionNumber: nextQNum,
            previousQuestions: prevQs,
          }),
        }
      );
      setCurrentQuestion(res.question);
      setContextTip(res.contextTip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate interview question.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleStartNewSession = async () => {
    const newId = `sess_${Date.now()}`;
    setSessionId(newId);
    setQuestionNumber(1);
    setAskedQuestions([]);
    setSessionEvals([]);
    await fetchQuestion(1, []);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    setError(null);
    try {
      setEvalLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; evaluation: InterviewEvaluation }>(
        '/api/agents/interview/evaluate',
        {
          method: 'POST',
          body: JSON.stringify({
            targetRole,
            interviewType,
            difficulty,
            sessionId,
            questionNumber,
            question: currentQuestion,
            userAnswer,
            voiceTranscriptUsed: voiceUsed,
          }),
        }
      );
      updateTwinState(res.twin);
      setLatestEval(res.evaluation);
      const updatedAsked = [...askedQuestions, currentQuestion];
      setAskedQuestions(updatedAsked);
      setSessionEvals((prev) => [...prev, res.evaluation]);
      setCurrentQuestion(null);
      setUserAnswer('');
      setVoiceUsed(false);
      setQuestionNumber((q) => q + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Interview evaluation failed.');
    } finally {
      setEvalLoading(false);
    }
  };

  const sessionAvg =
    sessionEvals.length > 0
      ? Math.round(
          sessionEvals.reduce((sum, ev) => sum + ev.overallScore, 0) / sessionEvals.length
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-1">
        <p className="text-xs font-medium text-cyan-400">
          Agent 9 · Interview Preparation Agent
        </p>
        <h2 className="text-xl font-bold text-slate-100">
          Role-Specific AI Mock Interview Studio
        </h2>
        <p className="text-sm text-slate-400 max-w-2xl">
          Run one-question-at-a-time Technical, HR, or Behavioral mock interviews calibrated to Beginner, Intermediate, or Advanced difficulty with detailed evaluation across accuracy, relevance, communication, and problem-solving.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div className="space-y-1.5">
          <label htmlFor="int-role" className="block text-xs font-medium text-slate-300">
            Target Role
          </label>
          <input
            id="int-role"
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="int-type" className="block text-xs font-medium text-slate-300">
            Interview Round
          </label>
          <select
            id="int-type"
            value={interviewType}
            onChange={(e) => setInterviewType(e.target.value as InterviewRoundType)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="Technical">Technical Interview</option>
            <option value="Behavioral">Behavioral Interview</option>
            <option value="HR">HR Interview</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="int-diff" className="block text-xs font-medium text-slate-300">
            Difficulty
          </label>
          <select
            id="int-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as ExperienceLevel)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="int-topic" className="block text-xs font-medium text-slate-300">
            Topic Focus (Optional)
          </label>
          <input
            id="int-topic"
            type="text"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="e.g., RAG, SQL, STAR conflict"
            className="w-full px-3 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <button
          type="button"
          onClick={handleStartNewSession}
          disabled={genLoading}
          className="py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2"
        >
          {genLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Preparing...</span>
            </>
          ) : (
            <>
              <MessageSquareText className="w-4 h-4" />
              <span>Start Mock Interview</span>
            </>
          )}
        </button>
      </div>

      {currentQuestion && (
        <form
          onSubmit={handleEvaluate}
          className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/40 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-400">
            <span>
              Question {questionNumber} · {interviewType} · {difficulty} · {targetRole}
            </span>
            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                  listening
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                    : 'border-slate-700 hover:border-cyan-500/40 text-slate-200'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{listening ? 'Stop Voice Dictation' : 'Use Voice Input'}</span>
              </button>
            )}
          </div>

          <h3 className="text-base font-semibold text-slate-100">{currentQuestion}</h3>
          {contextTip && <p className="text-xs text-slate-400">Interviewer focus: {contextTip}</p>}

          <textarea
            rows={5}
            required
            aria-label="Mock interview response"
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            placeholder="Type or dictate your structured answer with real project/coursework details..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              AI evaluates the written/transcribed response only (no vocal tone or body language claims).
            </span>
            <button
              type="submit"
              disabled={evalLoading}
              className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2"
            >
              {evalLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Evaluating Response...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Answer for Evaluation</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Session Report / Next Question Bar */}
      {sessionEvals.length > 0 && !currentQuestion && (
        <div className="p-5 rounded-xl bg-[#0E1525] border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-cyan-300">
              Current Interview Session · {sessionEvals.length} Question(s) Completed
            </div>
            <div className="text-slate-300">
              Session Average Score:{' '}
              <span className="font-mono font-bold text-slate-100 tabular-nums">
                {sessionAvg}/100
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={genLoading}
              onClick={() => fetchQuestion(questionNumber, askedQuestions)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              {genLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Next Question (Q{questionNumber})</span>
            </button>
          </div>
        </div>
      )}

      {latestEval && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <div className="text-xs text-cyan-400">
                {latestEval.interviewType} Evaluation ({latestEval.difficulty || 'Standard'}) ·{' '}
                {latestEval.targetRole}
              </div>
              <h3 className="text-sm font-semibold text-slate-100 mt-1">{latestEval.question}</h3>
            </div>
            <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
              {latestEval.overallScore}/100
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
              <div className="text-slate-400">Technical Accuracy</div>
              <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                {latestEval.accuracyScore}/100
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
              <div className="text-slate-400">Relevance</div>
              <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                {latestEval.relevanceScore ?? latestEval.accuracyScore}/100
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
              <div className="text-slate-400">Communication</div>
              <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                {latestEval.communicationScore ?? latestEval.clarityScore}/100
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
              <div className="text-slate-400">Problem Solving</div>
              <div className="font-mono text-lg font-bold text-slate-100 tabular-nums">
                {latestEval.problemSolvingScore ?? latestEval.confidenceScore}/100
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-emerald-400 mb-1">Strengths</div>
              <ul className="space-y-1 text-slate-300">
                {latestEval.strengths.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-amber-400 mb-1">Recommended Improvements</div>
              <ul className="space-y-1 text-slate-300">
                {latestEval.improvements.map((i) => (
                  <li key={i}>· {i}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
            <div className="font-semibold text-slate-200">Suggested Ideal Answer</div>
            <p className="text-slate-300 leading-relaxed">{latestEval.modelAnswerOutline}</p>
            <div className="font-semibold text-cyan-300 pt-2">Targeted Preparation Plan</div>
            <ul className="space-y-1 text-slate-400">
              {latestEval.prepPlan.map((step) => (
                <li key={step}>· {step}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Interview History */}
      {twin.interviewHistory.length > 0 && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Interview History ({twin.interviewHistory.length})
          </h3>
          <div className="divide-y divide-slate-800/70">
            {twin.interviewHistory.map((ev, idx) => (
              <button
                key={(ev.id || ev.evaluatedAt) + idx}
                type="button"
                onClick={() => setLatestEval(ev)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-800/20 px-2 rounded-lg transition-colors text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-200 truncate">{ev.question}</div>
                  <div className="text-slate-400">
                    {ev.interviewType} · {ev.difficulty || 'Standard'} · {ev.targetRole} ·{' '}
                    {new Date(ev.evaluatedAt).toLocaleDateString()}
                  </div>
                </div>
                <span className="font-mono font-bold text-cyan-300 shrink-0 tabular-nums">
                  {ev.overallScore}/100
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const PeersPage: React.FC = () => {
  const { twin, peers, apiFetch, updateTwinState, refreshPeers } = useSkillora();
  const [projectTheme, setProjectTheme] = useState(
    'Collaborative AI + full-stack web application for a 48-hour hackathon'
  );
  const [loading, setLoading] = useState(false);

  // Invite modal/inline form state
  const [invitingPeerId, setInvitingPeerId] = useState<string | null>(null);
  const [inviteRole, setInviteRole] = useState('Co-Builder / Full-Stack');
  const [inviteMessage, setInviteMessage] = useState(
    'Would love to team up and combine our complementary skills on this project.'
  );
  const [sendingInvite, setSendingInvite] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const handleToggleContactConsent = async () => {
    setError(null);
    try {
      setSavingPrivacy(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          contactShareConsent: !twin.contactShareConsent,
        }),
      });
      updateTwinState(res.twin);
      await refreshPeers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update contact privacy setting.');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleFormTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; proposal: TeamFormationProposal }>(
        '/api/agents/peers/team',
        {
          method: 'POST',
          body: JSON.stringify({ projectTheme }),
        }
      );
      updateTwinState(res.twin);
      await refreshPeers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Team matching failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendInvite = async (peerId: string) => {
    setError(null);
    try {
      setSendingInvite(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/peers/invitations', {
        method: 'POST',
        body: JSON.stringify({
          toUserId: peerId,
          projectTheme,
          proposedRole: inviteRole,
          message: inviteMessage,
        }),
      });
      updateTwinState(res.twin);
      setInvitingPeerId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send team invitation.');
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRespondInvite = async (invitationId: string, action: 'accept' | 'decline') => {
    setError(null);
    try {
      setRespondingId(invitationId);
      const res = await apiFetch<{ twin: StudentTwin }>(
        `/api/peers/invitations/${invitationId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not respond to invitation.');
    } finally {
      setRespondingId(null);
    }
  };

  const invitations = twin.teamInvitations ?? [];

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Peer Learning &amp; Hackathon Collaboration
          </p>
          <h2 className="text-xl font-bold text-slate-100">AI Peer &amp; Team Formation Lab</h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Match with registered Skillora students open to collaborating, send real team invitations, and generate complementary project role blueprints around your Digital Twin skills.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            disabled={savingPrivacy}
            checked={Boolean(twin.contactShareConsent)}
            onChange={handleToggleContactConsent}
            className="accent-indigo-500"
          />
          <span>Share my contact email with matched collaborators</span>
        </label>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form
        onSubmit={handleFormTeam}
        className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-end gap-4"
      >
        <div className="flex-1 min-w-[260px] space-y-1.5">
          <label htmlFor="team-theme" className="block text-xs font-medium text-slate-300">
            Hackathon or Collaborative Project Theme
          </label>
          <input
            id="team-theme"
            type="text"
            required
            value={projectTheme}
            onChange={(e) => setProjectTheme(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Designing Optimal Team...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate Team Formation</span>
            </>
          )}
        </button>
      </form>

      {/* Invitations Inbox / Sent */}
      {invitations.length > 0 && (
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Team Invitations ({invitations.length})
          </h3>
          <div className="space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="p-4 rounded-lg bg-[#070B14] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-slate-100">
                    {inv.direction === 'incoming'
                      ? `From ${inv.fromUserName}`
                      : `Sent to ${inv.toUserName}`}{' '}
                    · {inv.projectTheme}
                  </div>
                  <div className="text-cyan-300">Proposed Role: {inv.proposedRole}</div>
                  {inv.message && <p className="text-slate-400">{inv.message}</p>}
                </div>

                <div className="flex items-center gap-2">
                  {inv.direction === 'incoming' && inv.status === 'Pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={respondingId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, 'accept')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={respondingId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, 'decline')}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-rose-500/40 text-xs text-slate-300"
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <span
                      className={`font-semibold ${
                        inv.status === 'Accepted'
                          ? 'text-emerald-400'
                          : inv.status === 'Declined'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {inv.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {twin.teamProposals.length > 0 && (
        <div className="space-y-4">
          {twin.teamProposals.map((prop) => (
            <div
              key={prop.id}
              className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/30 space-y-4"
            >
              <div>
                <div className="text-xs text-cyan-400">AI Team Formation Plan</div>
                <h3 className="text-base font-bold text-slate-100 mt-0.5">{prop.projectTheme}</h3>
                <p className="text-xs text-slate-300 mt-1">{prop.synergySummary}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {prop.roleAssignments.map((role) => (
                  <div
                    key={role.memberName + role.role}
                    className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="font-semibold text-slate-100">{role.memberName}</div>
                    <div className="text-cyan-300 font-medium">{role.role}</div>
                    <div className="text-slate-400">
                      Skills: {role.requiredSkills.join(' · ')}
                    </div>
                    <p className="text-slate-400 pt-1 border-t border-slate-800/60">
                      {role.contribution}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Registered Collaborating Students */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Users className="w-4 h-4 text-indigo-400" />
          <span>Registered Students Open to Collaborate ({peers.length})</span>
        </div>
        {peers.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-xs text-slate-400">
            No other registered students are currently listed in your local workspace. As additional users sign up and enable collaboration, they appear here for live matching and team invitations.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {peers.map((peer) => {
              const alreadyInvited = invitations.some(
                (i) => i.direction === 'outgoing' && i.toUserId === peer.id
              );
              return (
                <div
                  key={peer.id}
                  className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-100 text-sm">{peer.name}</span>
                    <span className="text-cyan-300">{peer.careerGoal}</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {peer.degree} · {peer.year}
                  </div>
                  <div className="text-xs text-slate-300">Skills: {peer.skills.join(' · ')}</div>
                  <div className="text-xs text-slate-400">
                    Interests: {peer.interests.join(' · ') || 'General Tech'}
                  </div>
                  {peer.contactEmail && (
                    <div className="text-xs text-emerald-300">Contact: {peer.contactEmail}</div>
                  )}

                  <div className="pt-2 border-t border-slate-800/70">
                    {invitingPeerId === peer.id ? (
                      <div className="space-y-2.5 text-xs">
                        <input
                          type="text"
                          aria-label="Proposed collaborator role"
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          placeholder="Proposed Role"
                          className="w-full px-3 py-1.5 rounded bg-[#070B14] border border-slate-800 text-slate-100"
                        />
                        <input
                          type="text"
                          aria-label="Team invitation message"
                          value={inviteMessage}
                          onChange={(e) => setInviteMessage(e.target.value)}
                          placeholder="Invitation message"
                          className="w-full px-3 py-1.5 rounded bg-[#070B14] border border-slate-800 text-slate-100"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={sendingInvite}
                            onClick={() => handleSendInvite(peer.id)}
                            className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                          >
                            {sendingInvite ? 'Sending...' : 'Send Invite'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvitingPeerId(null)}
                            className="px-3 py-1.5 rounded border border-slate-700 text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={alreadyInvited}
                        onClick={() => setInvitingPeerId(peer.id)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                          alreadyInvited
                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        }`}
                      >
                        {alreadyInvited ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Invitation Sent</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Invite to Team</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
