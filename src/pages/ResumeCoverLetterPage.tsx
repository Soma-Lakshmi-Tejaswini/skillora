import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Mail,
  RefreshCw,
  Save,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type {
  CoverLetterRecord,
  GeneratedResumeDraft,
  LinkedInEnhancement,
  ResumeJobMatchResult,
  ResumeProfile,
  StudentTwin,
} from '../types/skillora';

function extractReadableTextFromPdfBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  // Extract literal text inside PDF text operators (...) when uncompressed
  const textMatches: string[] = [];
  const parenRegex = /\(([^()\\]{2,120})\)/g;
  let match: RegExpExecArray | null = parenRegex.exec(raw);
  while (match !== null) {
    const candidate = match[1].replace(/[^\x20-\x7E]/g, ' ').trim();
    if (/[a-zA-Z]{2,}/.test(candidate)) {
      textMatches.push(candidate);
    }
    match = parenRegex.exec(raw);
  }
  const combined = textMatches.join(' ').replace(/\s+/g, ' ').trim();
  if (combined.length >= 60) {
    return combined;
  }
  // Fallback: scan readable ASCII chunks
  const asciiChunks = raw.match(/[A-Za-z0-9.,:;/@+\-#() ]{5,}/g) ?? [];
  const filtered = asciiChunks
    .filter((chunk) => !/^(obj|endobj|stream|endstream|xref|trailer|startxref)/i.test(chunk.trim()))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return filtered;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const ResumeCoverLetterPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState } = useSkillora();

  const [tab, setTab] = useState<'resume' | 'cover-letter' | 'linkedin'>('resume');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [linkedinLoading, setLinkedinLoading] = useState(false);

  // Resume Intelligence state
  const [fileName, setFileName] = useState(twin?.resumeProfile?.fileName || '');
  const [resumeText, setResumeText] = useState(twin?.resumeProfile?.rawText || '');
  const [analyzingResume, setAnalyzingResume] = useState(false);

  // Job-specific resume match state
  const [matchRole, setMatchRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [matchCompany, setMatchCompany] = useState('');
  const [matchJd, setMatchJd] = useState('');
  const [matchingResume, setMatchingResume] = useState(false);

  // Resume builder/editor state
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [draftContent, setDraftContent] = useState(
    twin?.resumeProfile?.generatedDraft?.fullMarkdown || ''
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Cover Letter Generator state
  const [clCompany, setClCompany] = useState('');
  const [clRole, setClRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [clTone, setClTone] = useState<CoverLetterRecord['tone']>('Professional');
  const [clJobDesc, setClJobDesc] = useState('');
  const [generatingCl, setGeneratingCl] = useState(false);
  const [selectedLetterId, setSelectedLetterId] = useState<string | null>(
    twin?.coverLetters?.[0]?.id ?? null
  );
  const [editingLetterContent, setEditingLetterContent] = useState(
    twin?.coverLetters?.[0]?.content ?? ''
  );
  const [savingCl, setSavingCl] = useState(false);

  const savedDraftMarkdown = twin?.resumeProfile?.generatedDraft?.fullMarkdown || '';
  useEffect(() => {
    if (savedDraftMarkdown && !draftContent) {
      setDraftContent(savedDraftMarkdown);
    }
  }, [savedDraftMarkdown, draftContent]);

  const coverLetters = twin?.coverLetters ?? [];
  const activeLetter =
    coverLetters.find((l) => l.id === selectedLetterId) ?? coverLetters[0] ?? null;

  useEffect(() => {
    if (activeLetter) {
      setEditingLetterContent(activeLetter.content);
    }
  }, [activeLetter?.id, activeLetter?.content]);

  if (!twin) return null;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      const text = await file.text();
      setResumeText(text);
      setNotice(`Loaded ${file.name}. Click "Analyze Resume" to extract skills and ATS score.`);
      return;
    }

    if (lower.endsWith('.pdf')) {
      const buffer = await file.arrayBuffer();
      const extracted = extractReadableTextFromPdfBytes(buffer);
      if (extracted.length < 60) {
        setError(
          `Could not extract readable text from compressed/scanned PDF "${file.name}". Please copy & paste your resume text below.`
        );
        return;
      }
      setResumeText(extracted);
      setNotice(
        `Extracted text from ${file.name}. Review the text below and click "Analyze Resume".`
      );
      return;
    }

    setError('Unsupported file format. Upload .txt, .md, or text-based .pdf, or paste text directly.');
  };

  const handleAnalyzeResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (resumeText.trim().length < 25) {
      setError('Paste or upload at least a few lines of your resume before analyzing.');
      return;
    }
    try {
      setAnalyzingResume(true);
      const res = await apiFetch<{ twin: StudentTwin; resumeProfile: ResumeProfile }>(
        '/api/resume/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            rawText: resumeText,
            fileName: fileName || undefined,
          }),
        }
      );
      updateTwinState(res.twin);
      setNotice('Resume analyzed and synced to your Career Digital Twin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleMatchResumeToJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      setMatchingResume(true);
      const res = await apiFetch<{ twin: StudentTwin; jobMatch: ResumeJobMatchResult }>(
        '/api/resume/match',
        {
          method: 'POST',
          body: JSON.stringify({
            targetRole: matchRole,
            companyName: matchCompany || undefined,
            jobDescription: matchJd,
          }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Job-specific resume match failed.');
    } finally {
      setMatchingResume(false);
    }
  };

  const handleGenerateResumeDraft = async () => {
    setError(null);
    setNotice(null);
    try {
      setGeneratingDraft(true);
      const res = await apiFetch<{ twin: StudentTwin; draft: GeneratedResumeDraft }>(
        '/api/resume/generate',
        {
          method: 'POST',
          body: JSON.stringify({ targetRole: matchRole || twin.careerGoal }),
        }
      );
      updateTwinState(res.twin);
      setDraftContent(res.draft.fullMarkdown);
      setNotice('Generated a resume draft strictly from your verified & saved Digital Twin profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate resume draft.');
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleSaveDraft = async () => {
    setError(null);
    setNotice(null);
    try {
      setSavingDraft(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/resume/draft', {
        method: 'PUT',
        body: JSON.stringify({ fullMarkdown: draftContent }),
      });
      updateTwinState(res.twin);
      setNotice('Edited resume draft saved to Digital Twin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save resume draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleGenerateCoverLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      setGeneratingCl(true);
      const res = await apiFetch<{ twin: StudentTwin; coverLetter: CoverLetterRecord }>(
        '/api/cover-letter/generate',
        {
          method: 'POST',
          body: JSON.stringify({
            company: clCompany,
            targetRole: clRole,
            tone: clTone,
            jobDescription: clJobDesc,
          }),
        }
      );
      updateTwinState(res.twin);
      setSelectedLetterId(res.coverLetter.id);
      setEditingLetterContent(res.coverLetter.content);
      setNotice('Generated tailored cover letter using your real Digital Twin evidence.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate cover letter.');
    } finally {
      setGeneratingCl(false);
    }
  };

  const handleSaveLetterEdit = async () => {
    if (!activeLetter) return;
    setError(null);
    setNotice(null);
    try {
      setSavingCl(true);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/cover-letter/${activeLetter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: editingLetterContent }),
      });
      updateTwinState(res.twin);
      setNotice('Saved cover letter edits.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save cover letter.');
    } finally {
      setSavingCl(false);
    }
  };

  const handleDeleteLetter = async (letterId: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/cover-letter/${letterId}`, {
        method: 'DELETE',
      });
      updateTwinState(res.twin);
      if (selectedLetterId === letterId) {
        setSelectedLetterId(res.twin.coverLetters?.[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete cover letter.');
    }
  };

  const handleGenerateLinkedin = async () => {
    setError(null);
    setNotice(null);
    try {
      setLinkedinLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; linkedinProfile: LinkedInEnhancement }>(
        '/api/agents/linkedin-enhance',
        {
          method: 'POST',
          body: JSON.stringify({ targetRole: clRole || twin?.careerGoal }),
        }
      );
      updateTwinState(res.twin);
      setNotice('Generated LinkedIn profile optimization from your Digital Twin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate LinkedIn enhancement.');
    } finally {
      setLinkedinLoading(false);
    }
  };

  const rp = twin.resumeProfile;

  return (
    <div className="space-y-6">
      {/* Header + Segmented Switcher */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Agent 7 · AI Resume Intelligence &amp; Cover Letter Studio
          </p>
          <h2 className="text-xl font-bold text-slate-100">
            Resume Analyzer, Builder &amp; Cover Letters
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Audit ATS compatibility, detect missing job keywords, build an honest resume from your Digital Twin, and craft tailored cover letters without invented credentials.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B14] border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('resume')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              tab === 'resume' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>AI Resume Intelligence</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('cover-letter')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              tab === 'cover-letter'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Cover Letter Studio ({coverLetters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('linkedin')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              tab === 'linkedin'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>LinkedIn Enhancer</span>
          </button>
        </div>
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

      {tab === 'resume' ? (
        <div className="space-y-6">
          {/* Upload & ATS Analyzer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleAnalyzeResume}
              className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  1. Upload or Paste Your Resume
                </h3>
                <label className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-500/50 text-xs font-medium text-cyan-300 cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .txt / .md / .pdf</span>
                  <input
                    type="file"
                    aria-label="Upload resume file"
                    accept=".txt,.md,.pdf"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {fileName && (
                <div className="text-[11px] text-slate-400 font-mono">Loaded file: {fileName}</div>
              )}

              <textarea
                rows={9}
                aria-label="Resume text content"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your current resume text here (education, skills, projects, coursework, internships)..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
              />

              <button
                type="submit"
                disabled={analyzingResume}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2"
              >
                {analyzingResume ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing ATS Compatibility &amp; Extracting Skills...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Resume (ATS &amp; Skill Extraction)</span>
                  </>
                )}
              </button>
            </form>

            {/* ATS Analysis Report */}
            <div className="lg:col-span-6 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
              {!rp ? (
                <div className="py-12 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-semibold text-slate-200">No Resume Analyzed Yet</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Upload or paste your resume on the left to compute an ATS compatibility score, detect missing keywords, and sync skills to your Digital Twin.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                    <div>
                      <div className="text-xs text-cyan-400">ATS Compatibility Audit</div>
                      <h3 className="text-base font-bold text-slate-100">
                        Resume Diagnostic ({twin.careerGoal})
                      </h3>
                    </div>
                    <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                      {rp.atsScore}/100
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="font-semibold text-slate-300">Extracted Skills</div>
                    <p className="text-slate-200">
                      {rp.extractedSkills.join(' · ') || 'No explicit skills detected'}
                    </p>
                  </div>

                  {rp.extractedExperience.length > 0 && (
                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-slate-300">Extracted Experience / Education</div>
                      <ul className="space-y-1 text-slate-400">
                        {rp.extractedExperience.map((exp) => (
                          <li key={exp}>· {exp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80 text-xs">
                    <div>
                      <div className="font-semibold text-rose-300 mb-1">Missing Role Keywords</div>
                      <ul className="space-y-1 text-slate-300">
                        {rp.missingKeywords.map((kw) => (
                          <li key={kw}>· {kw}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-300 mb-1">Actionable Improvements</div>
                      <ul className="space-y-1 text-slate-300">
                        {rp.suggestions.map((sg) => (
                          <li key={sg}>· {sg}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Job-Specific Resume Matcher */}
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <Target className="w-4 h-4 text-cyan-400" />
                <span>2. Job-Specific Resume Matcher</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Compare your resume &amp; Digital Twin against a specific job description to uncover exact keyword gaps before applying.
              </p>
            </div>

            <form onSubmit={handleMatchResumeToJob} className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4 space-y-3">
                <div className="space-y-1">
                  <label htmlFor="rm-match-role" className="block text-xs font-medium text-slate-300">
                    Target Role
                  </label>
                  <input
                    id="rm-match-role"
                    type="text"
                    required
                    value={matchRole}
                    onChange={(e) => setMatchRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="rm-match-comp" className="block text-xs font-medium text-slate-300">
                    Company (Optional)
                  </label>
                  <input
                    id="rm-match-comp"
                    type="text"
                    value={matchCompany}
                    onChange={(e) => setMatchCompany(e.target.value)}
                    placeholder="e.g., Stripe, Zoho, Atlassian"
                    className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={matchingResume}
                  className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2"
                >
                  {matchingResume ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Matching Keywords...</span>
                    </>
                  ) : (
                    <span>Compare Resume vs Job Description</span>
                  )}
                </button>
              </div>

              <div className="md:col-span-8 space-y-1">
                <label htmlFor="rm-match-jd" className="block text-xs font-medium text-slate-300">
                  Paste Job Description
                </label>
                <textarea
                  id="rm-match-jd"
                  rows={6}
                  required
                  value={matchJd}
                  onChange={(e) => setMatchJd(e.target.value)}
                  placeholder="Paste the role requirements, responsibilities, and preferred skills..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                />
              </div>
            </form>

            {rp?.jobMatch && (
              <div className="p-4 rounded-lg bg-[#070B14] border border-cyan-500/30 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">
                    Job Match Report · {rp.jobMatch.targetRole}
                    {rp.jobMatch.companyName ? ` @ ${rp.jobMatch.companyName}` : ''}
                  </span>
                  <span className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                    {rp.jobMatch.matchScore}% Match
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className="font-semibold text-emerald-400 mb-1">Matched Keywords</div>
                    <p className="text-slate-300">{rp.jobMatch.matchedKeywords.join(' · ') || 'None'}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-rose-300 mb-1">Missing Keywords</div>
                    <p className="text-slate-300">{rp.jobMatch.missingKeywords.join(' · ') || 'None'}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-indigo-300 mb-1">Tailoring Suggestions</div>
                    <ul className="space-y-1 text-slate-300">
                      {rp.jobMatch.tailoringSuggestions.map((s) => (
                        <li key={s}>· {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Honest Digital-Twin Resume Builder & Editor */}
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  3. Honest Digital-Twin Resume Builder &amp; Editor
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Synthesizes a clean resume using only your real skills, evaluated Project Lab builds, education, and official certifications—never inventing experience.
                </p>
              </div>
              <button
                type="button"
                disabled={generatingDraft}
                onClick={handleGenerateResumeDraft}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                {generatingDraft ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Building Draft...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{draftContent ? 'Regenerate Resume Draft' : 'Generate Resume Draft'}</span>
                  </>
                )}
              </button>
            </div>

            {draftContent && (
              <div className="space-y-3">
                <textarea
                  rows={14}
                  aria-label="Generated resume draft markdown"
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-[#070B14] border border-slate-800 font-mono text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-indigo-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingDraft}
                      onClick={handleSaveDraft}
                      className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingDraft ? 'Saving...' : 'Save Resume Edits'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(draftContent, 'resume-draft')}
                      className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                    >
                      {copiedKey === 'resume-draft' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'resume-draft' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${twin.name.toLowerCase().replace(/\s+/g, '_')}_resume.md`,
                          draftContent
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .md</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${twin.name.toLowerCase().replace(/\s+/g, '_')}_resume.txt`,
                          draftContent
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .txt</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cover Letter Generator Form */}
          <form
            onSubmit={handleGenerateCoverLetter}
            className="lg:col-span-5 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-100">
              Generate Tailored Cover Letter
            </h3>

            <div className="space-y-1.5">
              <label htmlFor="cl-comp" className="block text-xs font-medium text-slate-300">
                Company / Organization Name
              </label>
              <input
                id="cl-comp"
                type="text"
                required
                value={clCompany}
                onChange={(e) => setClCompany(e.target.value)}
                placeholder="e.g., Google, Razorpay, Hugging Face"
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="cl-role" className="block text-xs font-medium text-slate-300">
                  Target Role
                </label>
                <input
                  id="cl-role"
                  type="text"
                  required
                  value={clRole}
                  onChange={(e) => setClRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="cl-tone" className="block text-xs font-medium text-slate-300">
                  Writing Tone
                </label>
                <select
                  id="cl-tone"
                  value={clTone}
                  onChange={(e) => setClTone(e.target.value as CoverLetterRecord['tone'])}
                  className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
                >
                  <option value="Professional">Professional</option>
                  <option value="Enthusiastic">Enthusiastic</option>
                  <option value="Concise">Concise</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cl-jd" className="block text-xs font-medium text-slate-300">
                Job Description / Key Requirements
              </label>
              <textarea
                id="cl-jd"
                rows={6}
                value={clJobDesc}
                onChange={(e) => setClJobDesc(e.target.value)}
                placeholder="Paste the job summary or leave brief notes..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={generatingCl}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2"
            >
              {generatingCl ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Drafting Cover Letter...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Personalized Cover Letter</span>
                </>
              )}
            </button>
          </form>

          {/* Saved Letters + Editor */}
          <div className="lg:col-span-7 space-y-4">
            {coverLetters.length === 0 ? (
              <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
                <Mail className="w-8 h-8 text-slate-400 mx-auto" />
                <h3 className="text-sm font-semibold text-slate-200">
                  No Cover Letters Generated Yet
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Enter a target company and role on the left. Skillora pulls strictly from your verified skills, projects, and education to write an authentic letter.
                </p>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {coverLetters.map((letter) => (
                      <button
                        key={letter.id}
                        type="button"
                        onClick={() => {
                          setSelectedLetterId(letter.id);
                          setEditingLetterContent(letter.content);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          activeLetter?.id === letter.id
                            ? 'bg-indigo-600/20 border-indigo-400 text-indigo-200'
                            : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {letter.company} · {letter.targetRole}
                      </button>
                    ))}
                  </div>
                </div>

                {activeLetter && (
                  <div className="space-y-3 pt-2 border-t border-slate-800/80">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        {activeLetter.company} · {activeLetter.targetRole} · Tone:{' '}
                        {activeLetter.tone}
                      </span>
                      <span className="font-mono">
                        Updated {new Date(activeLetter.updatedAt).toLocaleDateString()}
                      </span>
                    </div>

                    <textarea
                      rows={12}
                      aria-label="Cover letter editor"
                      value={editingLetterContent}
                      onChange={(e) => setEditingLetterContent(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-indigo-500"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={savingCl}
                          onClick={handleSaveLetterEdit}
                          className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingCl ? 'Saving...' : 'Save Edits'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={generatingCl}
                          onClick={() => {
                            setClCompany(activeLetter.company);
                            setClRole(activeLetter.targetRole);
                            setClTone(activeLetter.tone);
                            setClJobDesc(activeLetter.jobDescriptionSnippet);
                          }}
                          className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Load into Regenerator</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(editingLetterContent, activeLetter.id)}
                          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                        >
                          {copiedKey === activeLetter.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === activeLetter.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `cover_letter_${activeLetter.company.toLowerCase().replace(/\s+/g, '_')}.txt`,
                              editingLetterContent
                            )
                          }
                          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLetter(activeLetter.id)}
                          className="px-3 py-2 rounded-lg border border-rose-500/30 hover:bg-rose-950/40 text-xs text-rose-300 flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'linkedin' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-cyan-400">
                LinkedIn Profile Enhancement Engine
              </div>
              <h3 className="text-base font-bold text-slate-100">
                Headline, About Summary, Featured Skills &amp; Experience Optimizer
              </h3>
              <p className="text-xs text-slate-400 max-w-2xl">
                Built exclusively from your verified Skillora Twin skills, project builds, and career target ({twin.careerGoal}).
              </p>
            </div>
            <button
              type="button"
              disabled={linkedinLoading}
              onClick={handleGenerateLinkedin}
              className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              {linkedinLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {twin.linkedinProfile ? 'Refresh LinkedIn Enhancement' : 'Generate LinkedIn Optimization'}
              </span>
            </button>
          </div>

          {twin.linkedinProfile ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-5">
                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cyan-300">Recommended Headline</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(twin.linkedinProfile!.headline, 'li-headline')}
                      className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                    >
                      {copiedKey === 'li-headline' ? (
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{copiedKey === 'li-headline' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-100 leading-relaxed bg-[#070B14] border border-slate-800 rounded-lg p-3.5">
                    {twin.linkedinProfile.headline}
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cyan-300">About Section Summary</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(twin.linkedinProfile!.aboutSummary, 'li-about')}
                      className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                    >
                      {copiedKey === 'li-about' ? (
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{copiedKey === 'li-about' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed bg-[#070B14] border border-slate-800 rounded-lg p-3.5">
                    {twin.linkedinProfile.aboutSummary}
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-2.5">
                  <div className="text-xs font-semibold text-cyan-300">
                    Impact-Oriented Experience &amp; Project Bullets
                  </div>
                  <ul className="space-y-2">
                    {twin.linkedinProfile.experienceBullets.map((b, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-200 bg-[#070B14] border border-slate-800 rounded-lg p-3"
                      >
                        · {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
                  <div className="text-xs font-semibold text-slate-100">Featured Skills to Pin</div>
                  <div className="flex flex-wrap gap-2">
                    {twin.linkedinProfile.featuredSkills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-xs font-medium text-indigo-200"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
                  <div className="text-xs font-semibold text-slate-100">
                    Profile Optimization Checklist
                  </div>
                  <ul className="space-y-2">
                    {twin.linkedinProfile.profileChecklist.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 space-y-1.5">
                  <div className="text-xs font-semibold text-indigo-300">Networking Strategy Tip</div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {twin.linkedinProfile.networkingTip}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
              <Briefcase className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <h4 className="text-sm font-semibold text-slate-200">
                No LinkedIn Enhancement Generated Yet
              </h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Click "Generate LinkedIn Optimization" above to create an authentic headline, summary, and skills checklist aligned to your Digital Twin.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
