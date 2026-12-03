import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  FolderGit2,
  History,
  Loader2,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { ReadinessRadialGauge } from '../components/Charts';
import { useSkillora } from '../context/SkilloraContext';
import type { PublicSharedProfile } from '../types/skillora';

const PROJECT_SHOWCASE_IMG = '/src/assets/images/project_ml_blueprint_1796278286652.jpg';

export const PublicSharePage: React.FC<{ slug: string }> = ({ slug }) => {
  const { closePublicShare, getPublicShareUrl, twin } = useSkillora();
  const [profile, setProfile] = useState<PublicSharedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/public/profile/${encodeURIComponent(slug)}`, { credentials: 'omit' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Shared profile not found.');
        }
        return data as { profile: PublicSharedProfile };
      })
      .then((data) => {
        if (active) setProfile(data.profile);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load shared profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const shareUrl = getPublicShareUrl(slug);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-200 flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
        <span>Loading Shared Skillora Portfolio...</span>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 text-center space-y-4">
          <h1 className="text-lg font-bold text-slate-100">Shared Link Unavailable</h1>
          <p className="text-xs text-slate-400">
            {error || 'This public portfolio link could not be found or public sharing was turned off.'}
          </p>
          <button
            type="button"
            onClick={closePublicShare}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Skillora Home</span>
          </button>
        </div>
      </div>
    );
  }

  const aiVerifiedSkills = profile.skills.filter((s) => s.source !== 'Self-Reported');
  const selfReportedSkills = profile.skills.filter((s) => s.source === 'Self-Reported');

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      <header className="sticky top-0 z-30 bg-[#070B14]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={closePublicShare}
              className="text-lg font-bold tracking-tight text-slate-100 hover:text-indigo-300 transition-colors"
            >
              Skillora
            </button>
            <span className="text-xs text-slate-500">· Public Career Portfolio &amp; Skill Passport</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link Copied' : 'Copy Share Link'}</span>
            </button>
            <button
              type="button"
              onClick={closePublicShare}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{twin ? 'Back to Workspace' : 'Open Skillora'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Candidate Overview & Readiness */}
        <section className="p-6 sm:p-8 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-2xl font-bold text-indigo-300 shrink-0">
                {profile.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-100">{profile.name}</h1>
                <p className="text-sm font-medium text-cyan-300 mt-0.5">
                  {profile.portfolio?.headline || `${profile.careerGoal} Candidate · ${profile.experienceLevel}`}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {profile.degree || 'Student'} ({profile.year}) · {profile.preferredLocation} · {profile.preferredWorkMode}
                </p>
              </div>
            </div>

            {profile.portfolio?.bio && (
              <p className="text-sm text-slate-300 leading-relaxed">{profile.portfolio.bio}</p>
            )}

            {profile.interests.length > 0 && (
              <div className="text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Focus Interests:</span>{' '}
                {profile.interests.join(' · ')}
              </div>
            )}

            {profile.portfolio?.highlights && profile.portfolio.highlights.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs text-slate-300">
                {profile.portfolio.highlights.map((h) => (
                  <div key={h} className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
                    · {h}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-xl bg-[#070B14] border border-slate-800/90 space-y-3">
            <ReadinessRadialGauge score={profile.readiness.overallScore} size={150} />
            <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center text-[11px]">
              <div>
                <div className="text-slate-400">Assess</div>
                <div className="font-mono font-bold text-slate-100 tabular-nums">
                  {profile.readiness.assessmentComponent}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Projects</div>
                <div className="font-mono font-bold text-slate-100 tabular-nums">
                  {profile.readiness.projectComponent}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Role Fit</div>
                <div className="font-mono font-bold text-slate-100 tabular-nums">
                  {profile.readiness.skillCoverageComponent}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Showcased Projects */}
        <section className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100">
              Engineering Projects ({profile.projects.length})
            </h2>
          </div>

          {profile.projects.length === 0 ? (
            <p className="text-xs text-slate-400">No projects published yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {profile.projects.map((proj, idx) => (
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
                      className="w-full h-40 object-cover border-b border-slate-800"
                    />
                  )}
                  <div className="p-5 space-y-2.5 flex-1">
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
                    <h3 className="text-base font-semibold text-slate-100">{proj.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{proj.description}</p>
                    <div className="text-xs text-cyan-300 pt-1">
                      {proj.technologies.join(' · ')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Skill Passport & Certifications */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-400" />
              <h2 className="text-base font-semibold text-slate-100">
                AI-Assessed &amp; Verified Skills ({aiVerifiedSkills.length})
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Verified via Skillora interactive challenges and Project Lab evaluations (distinct from accredited certifications).
            </p>
            {aiVerifiedSkills.length === 0 ? (
              <p className="text-xs text-slate-400">No AI-assessed skills verified yet.</p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {aiVerifiedSkills.map((sk) => (
                  <div key={sk.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-100">{sk.name}</div>
                      <div className="text-slate-400">
                        {sk.source} · {sk.proficiencyLabel}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {sk.level}/100
                    </span>
                  </div>
                ))}
              </div>
            )}

            {selfReportedSkills.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 text-xs">
                <div className="text-slate-400 mb-1">Self-Reported Baseline Skills:</div>
                <div className="text-slate-300">
                  {selfReportedSkills.map((s) => s.name).join(' · ')}
                </div>
              </div>
            )}
          </section>

          <section className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-100">
                Official Certifications &amp; Assessments
              </h2>
            </div>

            {profile.officialCertifications.length > 0 && (
              <div className="divide-y divide-slate-800/70">
                {profile.officialCertifications.map((cert) => (
                  <div key={cert.id} className="py-2.5 text-xs">
                    <div className="font-semibold text-slate-100">{cert.title}</div>
                    <div className="text-slate-400">
                      {cert.issuer} · {cert.issueDate}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {profile.recentChallenges.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Recent Skill Challenges ({profile.challengeCount})</span>
                </div>
                <div className="space-y-1.5">
                  {profile.recentChallenges.map((c) => (
                    <div
                      key={c.challengeTitle + c.evaluatedAt}
                      className="p-2.5 rounded-lg bg-[#070B14] border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-200 truncate">
                        {c.challengeTitle} ({c.targetSkill})
                      </span>
                      <span
                        className={`font-mono font-semibold shrink-0 tabular-nums ${
                          c.passed ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {c.score}/100
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile.journeyHighlights.length > 0 && (
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Recent Journey Milestones</span>
                </div>
                <div className="space-y-1.5 text-xs text-slate-400">
                  {profile.journeyHighlights.slice(0, 4).map((ev) => (
                    <div key={ev.id}>
                      <span className="text-cyan-400 font-mono">{ev.dayLabel}</span> · {ev.title}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
