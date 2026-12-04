import React, { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Edit3,
  Eye,
  FolderGit2,
  Globe,
  History,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { JourneyLineChart, ReadinessRadialGauge } from '../components/Charts';
import { useSkillora } from '../context/SkilloraContext';
import type {
  ExperienceLevel,
  JourneyEvent,
  LabProject,
  PortfolioProfile,
  StudentTwin,
} from '../types/skillora';

const PROJECT_SHOWCASE_IMG = '/src/assets/images/project_ml_blueprint_1796278286652.jpg';

export const SkillPassportPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [certTitle, setCertTitle] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certDate, setCertDate] = useState('2026-03');
  const [certId, setCertId] = useState('');
  const [savingCert, setSavingCert] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const aiAssessedSkills = twin.skills.filter((s) => s.source === 'AI-Assessed');
  const projectVerifiedSkills = twin.skills.filter((s) => s.source === 'Project-Verified');
  const selfReportedSkills = twin.skills.filter((s) => s.source === 'Self-Reported');

  const handleAddCert = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSavingCert(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/certifications', {
        method: 'POST',
        body: JSON.stringify({
          title: certTitle,
          issuer: certIssuer,
          issueDate: certDate,
          credentialId: certId,
        }),
      });
      updateTwinState(res.twin);
      setCertTitle('');
      setCertIssuer('');
      setCertId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add certification.');
    } finally {
      setSavingCert(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Explainable Readiness Ledger */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 flex flex-col items-center gap-2">
          <ReadinessRadialGauge score={twin.readiness.overallScore} size={160} />
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Previous: {twin.readiness.previousScore}/100 ·{' '}
            <span className={twin.readiness.delta >= 0 ? 'text-emerald-400' : 'text-amber-300'}>
              {twin.readiness.delta >= 0 ? `+${twin.readiness.delta}` : twin.readiness.delta} pts
            </span>
          </div>
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div>
            <p className="text-xs font-medium text-cyan-400">
              Verified Evidence Ledger · Explainable Readiness Engine
            </p>
            <h2 className="text-xl font-bold text-slate-100 mt-1">
              {twin.name}&apos;s AI Skill Passport
            </h2>
            <p className="text-xs text-slate-300 mt-1">{twin.readiness.changeReason}</p>
            <p className="text-[11px] text-slate-400 mt-1">{twin.readiness.formulaDescription}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80 text-xs">
            <div>
              <div className="text-slate-400">Assessments</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.assessmentComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Project Evidence</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.projectComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Role Skill Fit</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.skillCoverageComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Learning Progress</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.learningComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Mock Interviews</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.interviewComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Resume ATS</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.resumeComponent}/100
              </div>
            </div>
            <div>
              <div className="text-slate-400">Portfolio Quality</div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
                {twin.readiness.portfolioComponent}/100
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">{twin.readiness.disclaimer}</p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Clear Distinction: AI-Assessed vs Project-Verified vs Official Certifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                AI-Assessed &amp; Project-Verified Skills
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('assessment')}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Verify More →
            </button>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-semibold text-indigo-300">
              AI-Assessed Skills ({aiAssessedSkills.length})
            </div>
            {aiAssessedSkills.length === 0 ? (
              <p className="text-xs text-slate-400">
                Pass coding, technical, or aptitude challenges in Level 3 to verify skills here.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {aiAssessedSkills.map((sk) => (
                  <div key={sk.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-100">{sk.name}</div>
                      <div className="text-slate-400">
                        AI-Assessed · {sk.proficiencyLabel} · {sk.verifiedCount} assessment(s)
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-indigo-300 tabular-nums">
                      {sk.level}/100
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-3">
            <div className="text-xs font-semibold text-cyan-300">
              Project-Verified Skills ({projectVerifiedSkills.length})
            </div>
            {projectVerifiedSkills.length === 0 ? (
              <p className="text-xs text-slate-400">
                Complete and evaluate builds in Project Lab to earn project-verified skill proof.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {projectVerifiedSkills.map((sk) => (
                  <div key={sk.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-100">{sk.name}</div>
                      <div className="text-slate-400">
                        Project-Verified · {sk.proficiencyLabel} · {sk.verifiedCount} build(s)
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                      {sk.level}/100
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selfReportedSkills.length > 0 && (
            <div className="pt-3 border-t border-slate-800/80 text-xs">
              <div className="text-slate-400 mb-1">Self-Reported Baseline Skills (Unverified):</div>
              <div className="text-slate-300">
                {selfReportedSkills.map((s) => `${s.name} (${s.level}%)`).join(' · ')}
              </div>
            </div>
          )}
        </div>

        {/* Official Certifications */}
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Officially Certified Qualifications
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            External university coursework, cloud vendor exams, or accredited credentials held by the student—kept strictly separate from Skillora AI assessments.
          </p>

          {twin.officialCertifications.length === 0 ? (
            <p className="text-xs text-slate-400">No external official certifications recorded.</p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {twin.officialCertifications.map((cert) => (
                <div key={cert.id} className="py-3 text-xs space-y-0.5">
                  <div className="font-semibold text-slate-100">{cert.title}</div>
                  <div className="text-slate-400">
                    Issued by {cert.issuer} · {cert.issueDate}
                    {cert.credentialId ? ` · ID ${cert.credentialId}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddCert} className="pt-3 border-t border-slate-800/80 space-y-3">
            <div className="text-xs font-medium text-slate-300">Record Official Certification</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                aria-label="Certificate title"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
                placeholder="Certificate Title"
                className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
              <input
                type="text"
                required
                aria-label="Certificate issuing organization"
                value={certIssuer}
                onChange={(e) => setCertIssuer(e.target.value)}
                placeholder="Issuing Organization (e.g., AWS, NPTEL)"
                className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
              />
              <input
                type="text"
                aria-label="Certificate issue date"
                value={certDate}
                onChange={(e) => setCertDate(e.target.value)}
                placeholder="YYYY-MM"
                className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono"
              />
              <input
                type="text"
                aria-label="Certificate credential ID"
                value={certId}
                onChange={(e) => setCertId(e.target.value)}
                placeholder="Credential ID (optional)"
                className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={savingCert}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{savingCert ? 'Adding...' : 'Add Official Credential'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const PortfolioPage: React.FC = () => {
  const {
    twin,
    apiFetch,
    updateTwinState,
    setActivePage,
    getPublicShareUrl,
    openPublicSharePreview,
  } = useSkillora();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgErr, setImgErr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [togglingShare, setTogglingShare] = useState(false);

  // Add / edit / toggle project directly on Portfolio
  const [showAddProj, setShowAddProj] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pTech, setPTech] = useState('Python, React, TypeScript');
  const [pLevel, setPLevel] = useState<ExperienceLevel>(twin?.experienceLevel || 'Intermediate');
  const [savingProj, setSavingProj] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTech, setEditTech] = useState('');

  if (!twin) return null;

  const showcasedProjects = twin.projects.filter(
    (p) => p.addedToPortfolio || p.status === 'Evaluated'
  );
  const otherProjects = twin.projects.filter(
    (p) => !p.addedToPortfolio && p.status !== 'Evaluated'
  );

  const shareUrl = twin.shareSlug ? getPublicShareUrl(twin.shareSlug) : '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTogglePublicShare = async (enabled: boolean) => {
    setError(null);
    try {
      setTogglingShare(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/portfolio/share', {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update share visibility.');
    } finally {
      setTogglingShare(false);
    }
  };

  const handleGeneratePortfolio = async () => {
    setError(null);
    try {
      setLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; portfolio: PortfolioProfile }>(
        '/api/agents/portfolio',
        { method: 'POST' }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Portfolio generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddPortfolioProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSavingProj(true);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/projects/custom', {
        method: 'POST',
        body: JSON.stringify({
          title: pTitle,
          level: pLevel,
          targetRole: twin.careerGoal,
          description: pDesc,
          technologies: pTech
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          addToPortfolio: true,
        }),
      });
      updateTwinState(res.twin);
      setPTitle('');
      setPDesc('');
      setShowAddProj(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add portfolio project.');
    } finally {
      setSavingProj(false);
    }
  };

  const handleToggleFeatured = async (proj: LabProject) => {
    setError(null);
    try {
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/projects/${proj.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ addedToPortfolio: !proj.addedToPortfolio }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update project visibility.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setError(null);
    try {
      setSavingProj(true);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/projects/${editingId}`, {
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
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save edits.');
    } finally {
      setSavingProj(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    setError(null);
    try {
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/projects/${projectId}`, {
        method: 'DELETE',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove project.');
    }
  };

  const achievements = twin.challengeHistory.filter((c) => c.passed);

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Agent 7 · Portfolio Intelligence Agent
          </p>
          <h2 className="text-xl font-bold text-slate-100">AI Professional Portfolio Builder</h2>
          <p className="text-sm text-slate-400">
            Showcase your profile, skills, verified projects, achievements, certifications, and career goals with privacy controls.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGeneratePortfolio}
          disabled={loading}
          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors flex items-center gap-2 whitespace-nowrap"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Synthesizing...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{twin.portfolio ? 'Refresh AI Portfolio' : 'Generate AI Portfolio'}</span>
            </>
          )}
        </button>
      </div>

      {/* Shareable Public Link & Privacy Bar */}
      {shareUrl && (
        <div className="p-5 rounded-xl bg-[#0E1525] border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Shareable Public Portfolio Link (Accessible Without Login)</span>
              </div>
              <button
                type="button"
                disabled={togglingShare}
                onClick={() => handleTogglePublicShare(twin.isPubliclyShared === false)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                  twin.isPubliclyShared !== false
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {twin.isPubliclyShared !== false ? 'Public Visibility: ON' : 'Public Visibility: OFF'}
              </button>
            </div>
            <input
              type="text"
              readOnly
              aria-label="Public portfolio share URL"
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 font-mono text-xs text-slate-200"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Link!' : 'Copy Share Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => openPublicSharePreview(twin.shareSlug!)}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Open Public View</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Portfolio Profile Preview */}
      <div className="p-6 sm:p-8 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-6">
        <div className="flex flex-wrap items-center gap-5 pb-6 border-b border-slate-800/80">
          <div className="w-16 h-16 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xl font-bold text-indigo-300">
            {twin.name.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1 flex-1 min-w-[220px]">
            <h3 className="text-2xl font-bold text-slate-100">{twin.name}</h3>
            <p className="text-sm font-medium text-cyan-300">
              {twin.portfolio?.headline || `${twin.careerGoal} Candidate · ${twin.degree}`}
            </p>
            <p className="text-xs text-slate-400">
              Education: {twin.degree || twin.education || 'Student'} ({twin.year}) · Career Goal:{' '}
              {twin.careerGoal} · {twin.preferredLocation} ({twin.preferredWorkMode})
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Readiness Score</div>
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {twin.readiness.overallScore}/100
            </div>
          </div>
        </div>

        {/* About & Highlights */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-100">About</h4>
          {twin.portfolio ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">{twin.portfolio.bio}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                {twin.portfolio.highlights.map((h) => (
                  <div key={h} className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
                    · {h}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Targeting {twin.careerGoal}. Click &ldquo;Generate AI Portfolio&rdquo; above to synthesize a complete professional headline, bio, and highlights from your Digital Twin.
            </p>
          )}
        </div>

        {/* Skills, Achievements & Certifications */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
          <div className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2">
            <div className="font-semibold text-cyan-300">Skills ({twin.skills.length})</div>
            <p className="text-slate-300 leading-relaxed">
              {twin.skills.map((s) => `${s.name} (${s.level}%)`).join(' · ') || 'No skills logged'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2">
            <div className="font-semibold text-emerald-300">
              Verified Achievements ({achievements.length})
            </div>
            {achievements.length === 0 ? (
              <p className="text-slate-400">Pass challenges in Skill Intelligence to list achievements.</p>
            ) : (
              <ul className="space-y-1 text-slate-300">
                {achievements.slice(0, 4).map((a) => (
                  <li key={a.challengeId + a.evaluatedAt}>
                    · {a.challengeTitle} ({a.score}/100)
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="p-4 rounded-lg bg-[#070B14] border border-slate-800 space-y-2">
            <div className="font-semibold text-indigo-300">
              Official Certifications ({twin.officialCertifications.length})
            </div>
            {twin.officialCertifications.length === 0 ? (
              <p className="text-slate-400">Add external certifications in Skill Passport.</p>
            ) : (
              <ul className="space-y-1 text-slate-300">
                {twin.officialCertifications.map((c) => (
                  <li key={c.id}>
                    · {c.title} ({c.issuer})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Projects Showcase + Add / Edit / Remove */}
        <div className="pt-4 border-t border-slate-800/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100">
              Portfolio Projects ({showcasedProjects.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowAddProj((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddProj ? 'Close Form' : 'Add Portfolio Project'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('project-lab')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 px-2 py-1.5"
              >
                Open Project Lab →
              </button>
            </div>
          </div>

          {showAddProj && (
            <form
              onSubmit={handleAddPortfolioProject}
              className="p-4 rounded-lg bg-[#070B14] border border-cyan-500/30 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs"
            >
              <input
                type="text"
                required
                aria-label="Portfolio project title"
                value={pTitle}
                onChange={(e) => setPTitle(e.target.value)}
                placeholder="Project Title"
                className="sm:col-span-8 px-3 py-2 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
              />
              <select
                aria-label="Portfolio project difficulty level"
                value={pLevel}
                onChange={(e) => setPLevel(e.target.value as ExperienceLevel)}
                className="sm:col-span-4 px-3 py-2 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <textarea
                rows={2}
                required
                aria-label="Portfolio project description"
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="What problem does this project solve and what results did you achieve?"
                className="sm:col-span-12 px-3 py-2 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
              />
              <input
                type="text"
                aria-label="Portfolio project technologies"
                value={pTech}
                onChange={(e) => setPTech(e.target.value)}
                placeholder="Technologies (comma-separated)"
                className="sm:col-span-9 px-3 py-2 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
              />
              <button
                type="submit"
                disabled={savingProj}
                className="sm:col-span-3 py-2 px-3 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
              >
                {savingProj ? 'Adding...' : 'Save to Portfolio'}
              </button>
            </form>
          )}

          {showcasedProjects.length === 0 ? (
            <div className="p-8 rounded-lg bg-[#070B14] border border-dashed border-slate-800 text-center space-y-2">
              <FolderGit2 className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-400">
                Add a project above or complete and evaluate a project in Project Lab to feature verified case studies here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {showcasedProjects.map((proj, idx) => (
                <div
                  key={proj.id}
                  className="rounded-xl overflow-hidden bg-[#070B14] border border-slate-800 flex flex-col"
                >
                  {idx === 0 && !imgErr && (
                    <img
                      src={PROJECT_SHOWCASE_IMG}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErr(true)}
                      className="w-full h-44 object-cover border-b border-slate-800"
                    />
                  )}
                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    {editingId === proj.id ? (
                      <form onSubmit={handleSaveEdit} className="space-y-2.5 text-xs">
                        <input
                          type="text"
                          required
                          aria-label="Edit project title"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                        />
                        <textarea
                          rows={3}
                          required
                          aria-label="Edit project description"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full px-3 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                        />
                        <input
                          type="text"
                          aria-label="Edit project technologies"
                          value={editTech}
                          onChange={(e) => setEditTech(e.target.value)}
                          className="w-full px-3 py-1.5 rounded bg-[#0E1525] border border-slate-800 text-slate-100"
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 rounded border border-slate-700 text-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1 rounded bg-indigo-600 text-white font-semibold"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>
                            {proj.level} · {proj.targetRole}
                          </span>
                          {proj.aiFeedback && (
                            <span className="font-mono text-emerald-400 tabular-nums">
                              Score {proj.aiFeedback.score}/100
                            </span>
                          )}
                        </div>
                        <h5 className="text-base font-semibold text-slate-100">{proj.title}</h5>
                        <p className="text-xs text-slate-300 leading-relaxed">{proj.description}</p>
                        <div className="text-xs text-cyan-300">{proj.technologies.join(' · ')}</div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80 text-xs">
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(proj)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        Hide from Showcase
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(proj.id);
                            setEditTitle(proj.title);
                            setEditDesc(proj.description);
                            setEditTech(proj.technologies.join(', '));
                          }}
                          className="text-slate-300 hover:text-white flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id)}
                          className="text-rose-300 hover:text-rose-200 flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {otherProjects.length > 0 && (
            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="text-slate-400 font-medium">
                Other Lab Projects Not Yet Showcased ({otherProjects.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {otherProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleToggleFeatured(p)}
                    className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 hover:border-cyan-500/40 text-slate-300"
                  >
                    + Feature &ldquo;{p.title}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const JourneyReplayPage: React.FC = () => {
  const { twin } = useSkillora();
  const [range, setRange] = useState<'all' | 'monthly' | 'weekly'>('all');
  const [pillarFilter, setPillarFilter] = useState<'All' | JourneyEvent['pillar']>('All');

  if (!twin) return null;

  const now = Date.now();
  const cutoffMs =
    range === 'weekly'
      ? now - 7 * 86_400_000
      : range === 'monthly'
        ? now - 30 * 86_400_000
        : 0;

  const filteredEvents = twin.journeyLog.filter((ev) => {
    if (cutoffMs > 0) {
      const ts = new Date(ev.timestamp).getTime();
      if (Number.isNaN(ts) || ts < cutoffMs) return false;
    }
    if (pillarFilter !== 'All' && ev.pillar !== pillarFilter) return false;
    return true;
  });

  const firstSnapshot = filteredEvents[0] ?? twin.journeyLog[0];
  const latestReadiness = twin.readiness.overallScore;
  const initialReadiness = firstSnapshot?.readinessSnapshot ?? 0;
  const readinessGain = latestReadiness - initialReadiness;
  const verifiedSkillsCount = twin.skills.filter((s) => s.source !== 'Self-Reported').length;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Transformation Timeline · Digital Twin History
          </p>
          <h2 className="text-xl font-bold text-slate-100">Career Journey Replay</h2>
          <p className="text-sm text-slate-400">
            Chronological replay of your saved discovery assessments, skill verifications, learning milestones, project builds, resume updates, interviews, and applications.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B14] border border-slate-800 text-xs">
          {(
            [
              { id: 'weekly', label: 'Weekly (7d)' },
              { id: 'monthly', label: 'Monthly (30d)' },
              { id: 'all', label: 'Complete Journey' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                range === r.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Before vs Now Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3">
          <div className="text-xs font-semibold text-slate-400">
            {range === 'all' ? 'Day 1 · Starting Baseline' : 'Period Starting Snapshot'}
          </div>
          <div className="text-lg font-bold text-slate-100">
            Readiness Score:{' '}
            <span className="font-mono tabular-nums">{initialReadiness}/100</span>
          </div>
          <p className="text-xs text-slate-400">
            {firstSnapshot?.description || 'Initial student profile created.'}
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/30 space-y-3">
          <div className="text-xs font-semibold text-cyan-400">Current State · Live Digital Twin</div>
          <div className="text-lg font-bold text-slate-100 flex items-center gap-3">
            <span>
              Readiness Score:{' '}
              <span className="font-mono tabular-nums text-cyan-300">{latestReadiness}/100</span>
            </span>
            <span
              className={`font-mono text-xs tabular-nums ${
                readinessGain >= 0 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              ({readinessGain >= 0 ? `+${readinessGain}` : readinessGain} pts)
            </span>
          </div>
          <p className="text-xs text-slate-300">
            {verifiedSkillsCount} verified skill(s) · {twin.challengeHistory.length} challenge(s) ·{' '}
            {twin.projects.filter((p) => p.status === 'Evaluated').length} evaluated project(s) ·{' '}
            {twin.interviewHistory.length} interview(s) · {twin.applications.length} tracked role(s)
          </p>
        </div>
      </div>

      {/* Line Chart */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <h3 className="text-sm font-semibold text-slate-100">Readiness Growth Curve</h3>
        <JourneyLineChart events={filteredEvents} />
      </div>

      {/* Pillar Filters + Chronological Timeline */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Milestone Replay ({filteredEvents.length} saved events)
            </h3>
          </div>
          <select
            aria-label="Filter journey by pillar"
            value={pillarFilter}
            onChange={(e) => setPillarFilter(e.target.value as typeof pillarFilter)}
            className="px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="All">All Pillars</option>
            <option value="Discovery">Discovery</option>
            <option value="Simulation">Simulation</option>
            <option value="Assessment">Assessment</option>
            <option value="Learning">Learning</option>
            <option value="Project Lab">Project Lab</option>
            <option value="Resume">Resume &amp; Cover Letter</option>
            <option value="Portfolio">Portfolio</option>
            <option value="Opportunities">Opportunities</option>
            <option value="Interview">Interview</option>
            <option value="Peers">Peers</option>
            <option value="Profile">Profile</option>
          </select>
        </div>

        {filteredEvents.length === 0 ? (
          <p className="text-xs text-slate-400">
            No saved events match this timeframe and pillar filter yet.
          </p>
        ) : (
          <div className="space-y-4 border-l border-slate-800 pl-5 ml-2">
            {filteredEvents.map((ev) => (
              <div key={ev.id} className="relative space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-cyan-400">
                    {ev.dayLabel} · {ev.pillar} · {new Date(ev.timestamp).toLocaleDateString()}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    Readiness {ev.readinessSnapshot}/100
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-100">{ev.title}</div>
                <p className="text-xs text-slate-400">{ev.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
