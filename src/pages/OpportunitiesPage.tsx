import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import { sanitizeExternalUrl } from '../utils/url';
import type {
  CompanyInsightReport,
  ExperienceLevel,
  OpportunityItem,
  OpportunityMatchAnalysis,
  StudentTwin,
  WorkMode,
} from '../types/skillora';

export const OpportunitiesPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  // Live job search query inputs synced to chosen career
  const [searchRole, setSearchRole] = useState(twin?.careerGoal || 'AI Engineer');
  const [searchType, setSearchType] = useState<'All' | OpportunityItem['opportunityType']>('All');
  const [searchLocation, setSearchLocation] = useState(twin?.preferredLocation || 'Remote');
  const [searchWorkMode, setSearchWorkMode] = useState<WorkMode>(twin?.preferredWorkMode || 'Any');
  const [searchingLive, setSearchingLive] = useState(false);

  // Custom job posting parser toggle
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [customText, setCustomText] = useState('');
  const [parsingCustom, setParsingCustom] = useState(false);

  // Client-side list filters
  const [filterQuery, setFilterQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | OpportunityItem['opportunityType']>('All');
  const [workModeFilter, setWorkModeFilter] = useState<'All' | Exclude<WorkMode, 'Any'>>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | ExperienceLevel>('All');
  const [loadingSample, setLoadingSample] = useState(false);

  const [selectedOppId, setSelectedOppId] = useState<string | null>(
    twin?.opportunities[0]?.id ?? null
  );
  const [resumeSnippet, setResumeSnippet] = useState('');
  const [matchLoading, setMatchLoading] = useState(false);
  const [insightLoading, setInsightLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoFetchedKeyRef = useRef<string | null>(null);

  const runLiveSearchQuery = useCallback(
    async (opts?: {
      role?: string;
      opportunityType?: 'All' | OpportunityItem['opportunityType'];
      location?: string;
      workMode?: WorkMode;
    }) => {
      const targetRole = opts?.role ?? searchRole;
      const targetType = opts?.opportunityType ?? searchType;
      const targetLocation = opts?.location ?? searchLocation;
      const targetMode = opts?.workMode ?? searchWorkMode;

      setError(null);
      try {
        setSearchingLive(true);
        const res = await apiFetch<{ twin: StudentTwin; opportunities: OpportunityItem[] }>(
          '/api/agents/opportunities/search',
          {
            method: 'POST',
            body: JSON.stringify({
              role: targetRole,
              opportunityType: targetType,
              location: targetLocation,
              workMode: targetMode,
            }),
          }
        );
        updateTwinState(res.twin);
        if (res.opportunities[0]) {
          setSelectedOppId(res.opportunities[0].id);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Live opportunity search failed.';
        setError(msg);
        if (msg.toLowerCase().includes('quota')) {
          setShowCustomForm(true);
        }
      } finally {
        setSearchingLive(false);
      }
    },
    [apiFetch, searchLocation, searchRole, searchType, searchWorkMode, updateTwinState]
  );

  // Sync searchRole & auto-load live opportunities for the student's chosen career
  useEffect(() => {
    if (!twin?.careerGoal) return;
    setSearchRole(twin.careerGoal);
    const hasLiveForCareer =
      twin.opportunitySearchRole?.toLowerCase() === twin.careerGoal.toLowerCase() &&
      twin.opportunities.some((o) => !o.isUserAdded);

    const guardKey = `${twin.id}::${twin.careerGoal.toLowerCase()}`;
    if (!hasLiveForCareer && autoFetchedKeyRef.current !== guardKey) {
      autoFetchedKeyRef.current = guardKey;
      void runLiveSearchQuery({
        role: twin.careerGoal,
        opportunityType: 'All',
        location: twin.preferredLocation || 'Remote',
        workMode: twin.preferredWorkMode || 'Any',
      });
    }
  }, [
    twin?.id,
    twin?.careerGoal,
    twin?.opportunitySearchRole,
    twin?.opportunities,
    twin?.preferredLocation,
    twin?.preferredWorkMode,
    runLiveSearchQuery,
  ]);

  const studentSkillSet = useMemo(
    () => new Set((twin?.skills ?? []).map((s) => s.name.toLowerCase())),
    [twin?.skills]
  );

  const enrichedOpportunities = useMemo(() => {
    const list = twin?.opportunities ?? [];
    return list
      .map((opp) => {
        const matched = opp.requiredSkills.filter((r) => studentSkillSet.has(r.toLowerCase()));
        const missing = opp.requiredSkills.filter((r) => !studentSkillSet.has(r.toLowerCase()));
        const overlapScore = Math.round(
          (matched.length / Math.max(1, opp.requiredSkills.length)) * 100
        );
        return { opp, matched, missing, overlapScore };
      })
      .filter(({ opp }) => {
        if (typeFilter !== 'All' && opp.opportunityType !== typeFilter) return false;
        if (workModeFilter !== 'All' && opp.workMode !== workModeFilter) return false;
        if (levelFilter !== 'All' && opp.experienceLevel !== levelFilter) return false;
        if (companyFilter.trim()) {
          if (!opp.organization.toLowerCase().includes(companyFilter.trim().toLowerCase())) {
            return false;
          }
        }
        if (skillFilter.trim()) {
          const sq = skillFilter.trim().toLowerCase();
          const skillsBlob = [...opp.requiredSkills, ...opp.preferredSkills].join(' ').toLowerCase();
          if (!skillsBlob.includes(sq)) return false;
        }
        if (filterQuery.trim()) {
          const q = filterQuery.trim().toLowerCase();
          const blob = `${opp.title} ${opp.organization} ${opp.category} ${opp.location} ${opp.requiredSkills.join(' ')} ${opp.preferredSkills.join(' ')}`.toLowerCase();
          if (!blob.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.overlapScore - a.overlapScore);
  }, [
    twin?.opportunities,
    studentSkillSet,
    typeFilter,
    workModeFilter,
    levelFilter,
    companyFilter,
    skillFilter,
    filterQuery,
  ]);

  if (!twin) return null;

  const activeEntry =
    enrichedOpportunities.find((e) => e.opp.id === selectedOppId) ??
    enrichedOpportunities[0] ??
    null;
  const activeOpp = activeEntry?.opp ?? null;
  const aiAnalysis: OpportunityMatchAnalysis | undefined = activeOpp
    ? twin.opportunityAnalyses[activeOpp.id]
    : undefined;
  const trackedApp = activeOpp
    ? twin.applications.find((a) => a.opportunityId === activeOpp.id)
    : undefined;

  const smartAlerts = twin.opportunities
    .map((opp) => {
      const matched = opp.requiredSkills.filter((r) => studentSkillSet.has(r.toLowerCase())).length;
      const missing = opp.requiredSkills.filter((r) => !studentSkillSet.has(r.toLowerCase()));
      const pct = Math.round((matched / Math.max(1, opp.requiredSkills.length)) * 100);
      return { opp, pct, missing };
    })
    .filter((item) => item.pct >= 40)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 2);

  const handleLiveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLiveSearchQuery();
  };

  const handleQuickCareerSwitch = async (roleName: string) => {
    setSearchRole(roleName);
    setTypeFilter('All');
    await runLiveSearchQuery({ role: roleName, opportunityType: searchType });
  };

  const handleParseCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setParsingCustom(true);
      const res = await apiFetch<{ twin: StudentTwin; opportunity: OpportunityItem }>(
        '/api/agents/opportunities/parse',
        {
          method: 'POST',
          body: JSON.stringify({
            rawDescription: customText,
            sourceUrl: customUrl,
          }),
        }
      );
      updateTwinState(res.twin);
      setSelectedOppId(res.opportunity.id);
      setCustomText('');
      setCustomUrl('');
      setShowCustomForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse job posting.');
    } finally {
      setParsingCustom(false);
    }
  };

  const handleRunAiMatch = async (includeCoverLetter: boolean) => {
    if (!activeOpp) return;
    setError(null);
    try {
      setMatchLoading(true);
      const res = await apiFetch<{ twin: StudentTwin; analysis: OpportunityMatchAnalysis }>(
        '/api/agents/opportunity/match',
        {
          method: 'POST',
          body: JSON.stringify({
            opportunityId: activeOpp.id,
            includeCoverLetter,
            resumeSnippet: resumeSnippet.trim() || undefined,
          }),
        }
      );
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Opportunity match analysis failed.');
    } finally {
      setMatchLoading(false);
    }
  };

  const handleGenerateCompanyInsights = async () => {
    if (!activeOpp) return;
    setError(null);
    try {
      setInsightLoading(true);
      const res = await apiFetch<{
        twin: StudentTwin;
        insights: CompanyInsightReport;
        insightKey: string;
      }>('/api/agents/company-insights', {
        method: 'POST',
        body: JSON.stringify({
          opportunityId: activeOpp.id,
          companyOrSector: activeOpp.organization,
          roleTitle: activeOpp.title,
        }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch company & industry insights.');
    } finally {
      setInsightLoading(false);
    }
  };

  const handleLoadSampleMode = async () => {
    setError(null);
    try {
      setLoadingSample(true);
      const res = await apiFetch<{ twin: StudentTwin; opportunities: OpportunityItem[] }>(
        '/api/opportunities/sample-mode',
        {
          method: 'POST',
          body: JSON.stringify({ role: searchRole || twin.careerGoal }),
        }
      );
      updateTwinState(res.twin);
      if (res.opportunities[0]) {
        setSelectedOppId(res.opportunities[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample career templates.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleTrackAction = async (action: 'save' | 'apply') => {
    if (!activeOpp) return;
    setError(null);
    try {
      setActionLoading(action);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          opportunityId: activeOpp.id,
          action,
        }),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update application tracker.');
    } finally {
      setActionLoading(null);
    }
  };

  const recommendedCareers = Array.from(
    new Set([
      twin.careerGoal,
      ...(twin.discoveryResult?.recommendations ?? []).map((r) => r.role),
    ])
  ).slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-cyan-400">
              Agent 8 · Live Career-Matched Job &amp; Internship Finder
            </p>
            <h2 className="text-xl font-bold text-slate-100">AI Job &amp; Internship Hub</h2>
            <p className="text-sm text-slate-400 max-w-2xl">
              Live jobs and internships fetched automatically for your chosen career ({twin.careerGoal}), matched against your skills with instant eligibility and cover letter support.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={searchingLive}
              onClick={() => runLiveSearchQuery()}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${searchingLive ? 'animate-spin' : ''}`} />
              <span>{searchingLive ? 'Loading Live Jobs...' : 'Refresh Live Openings'}</span>
            </button>
            <button
              type="button"
              disabled={loadingSample}
              onClick={handleLoadSampleMode}
              className="px-4 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 whitespace-nowrap"
            >
              {loadingSample ? 'Loading Demo...' : 'Load Sample Demo Mode'}
            </button>
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Analyze Custom Posting</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('applications')}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 whitespace-nowrap"
            >
              Tracker ({twin.applications.length}) →
            </button>
          </div>
        </div>

        {/* Chosen Career Quick Selector */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 font-medium">Explore live roles for:</span>
          {recommendedCareers.map((career) => {
            const isSelected = searchRole.toLowerCase() === career.toLowerCase();
            return (
              <button
                key={career}
                type="button"
                disabled={searchingLive}
                onClick={() => handleQuickCareerSwitch(career)}
                className={`px-3 py-1.5 rounded-lg font-medium border transition-colors ${
                  isSelected
                    ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-200'
                    : 'bg-[#070B14] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {career === twin.careerGoal ? `${career} (Chosen Career)` : career}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Google Search Bar */}
      <form
        onSubmit={handleLiveSearch}
        className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div className="space-y-1.5">
          <label htmlFor="live-role" className="block text-xs font-medium text-slate-300">
            Role / Target Career
          </label>
          <input
            id="live-role"
            type="text"
            required
            value={searchRole}
            onChange={(e) => setSearchRole(e.target.value)}
            placeholder="e.g., AI Engineer, Software Developer"
            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="live-type" className="block text-xs font-medium text-slate-300">
            Opportunity Type
          </label>
          <select
            id="live-type"
            value={searchType}
            onChange={(e) => setSearchType(e.target.value as typeof searchType)}
            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="All">All Opportunity Types</option>
            <option value="Internship">Internship</option>
            <option value="Fresher Job">Fresher Job</option>
            <option value="Entry-Level Job">Entry-Level Job</option>
            <option value="Hackathon">Hackathon</option>
            <option value="Competition">Competition</option>
            <option value="Scholarship">Scholarship</option>
            <option value="Workshop">Workshop</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="live-loc" className="block text-xs font-medium text-slate-300">
            Location
          </label>
          <input
            id="live-loc"
            type="text"
            value={searchLocation}
            onChange={(e) => setSearchLocation(e.target.value)}
            placeholder="e.g., Bengaluru, Remote, US"
            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="live-mode" className="block text-xs font-medium text-slate-300">
            Work Mode
          </label>
          <select
            id="live-mode"
            value={searchWorkMode}
            onChange={(e) => setSearchWorkMode(e.target.value as WorkMode)}
            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="Any">Any</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={searchingLive}
          className="py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {searchingLive ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Searching Live Web...</span>
            </>
          ) : (
            <>
              <Globe className="w-4 h-4" />
              <span>Find Live Opportunities</span>
            </>
          )}
        </button>
      </form>

      {/* Optional Custom Job Posting Form */}
      {showCustomForm && (
        <form
          onSubmit={handleParseCustom}
          className="p-6 rounded-xl bg-[#0E1525] border border-indigo-500/30 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Add a Real Job Posting to Analyze Against Your Digital Twin
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <input
            type="url"
            aria-label="Custom job posting URL"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Posting URL (optional, e.g., https://careers.company.com/...)"
            className="w-full px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
          <textarea
            rows={4}
            required
            aria-label="Custom job posting description"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Paste the job description, required skills, and eligibility criteria here..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
          <button
            type="submit"
            disabled={parsingCustom}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white flex items-center gap-2"
          >
            {parsingCustom ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{parsingCustom ? 'Parsing Posting...' : 'Parse & Add to Hub'}</span>
          </button>
        </form>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Smart Opportunity Alerts */}
      {smartAlerts.length > 0 && (
        <div className="p-4 rounded-xl bg-indigo-950/30 border border-indigo-500/30 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <Bell className="w-4 h-4" />
            <span>High-Alignment Alerts from Your Discovered Opportunities</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {smartAlerts.map(({ opp, pct, missing }) => (
              <button
                key={opp.id}
                type="button"
                onClick={() => setSelectedOppId(opp.id)}
                className="p-3 rounded-lg bg-[#070B14]/80 border border-slate-800 hover:border-indigo-500/40 text-left text-xs transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">{opp.title}</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{pct}% overlap</span>
                </div>
                <div className="text-slate-400 mt-1">
                  {opp.organization} ·{' '}
                  {missing.length > 0 ? `Gap: ${missing.join(', ')}` : 'All required skills matched'}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Category Tabs (Internships, Jobs, Hackathons, Competitions, Scholarships, Workshops) */}
      {twin.opportunities.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter opportunities by category">
          {(
            [
              { value: 'All', label: 'All Opportunities' },
              { value: 'Internship', label: 'Internships' },
              { value: 'Fresher Job', label: 'Fresher Jobs' },
              { value: 'Entry-Level Job', label: 'Entry-Level Jobs' },
              { value: 'Hackathon', label: 'Hackathons' },
              { value: 'Competition', label: 'Competitions' },
              { value: 'Scholarship', label: 'Scholarships' },
              { value: 'Workshop', label: 'Workshops' },
            ] as const
          ).map((cat) => {
            const count =
              cat.value === 'All'
                ? twin.opportunities.length
                : twin.opportunities.filter((o) => o.opportunityType === cat.value).length;
            const active = typeFilter === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTypeFilter(cat.value);
                  const firstMatch =
                    cat.value === 'All'
                      ? twin.opportunities[0]
                      : twin.opportunities.find((o) => o.opportunityType === cat.value);
                  if (firstMatch) setSelectedOppId(firstMatch.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-[#0E1525] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <span>{cat.label}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Local Filter Controls when opportunities exist */}
      {twin.opportunities.length > 0 && (
        <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              aria-label="Filter opportunities by role or keyword"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Role or keyword..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
            />
          </div>
          <input
            type="text"
            aria-label="Filter by company"
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            placeholder="Company..."
            className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
          <input
            type="text"
            aria-label="Filter by skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            placeholder="Skill (e.g. Python)..."
            className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          />
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="All">All Types</option>
            <option value="Internship">Internships</option>
            <option value="Fresher Job">Fresher Jobs</option>
            <option value="Entry-Level Job">Entry-Level Jobs</option>
            <option value="Hackathon">Hackathons</option>
            <option value="Competition">Competitions</option>
            <option value="Scholarship">Scholarships</option>
            <option value="Workshop">Workshops</option>
          </select>
          <select
            aria-label="Filter by mode"
            value={workModeFilter}
            onChange={(e) => setWorkModeFilter(e.target.value as typeof workModeFilter)}
            className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="All">All Modes</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>
          <select
            aria-label="Filter by level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as typeof levelFilter)}
            className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100"
          >
            <option value="All">All Levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      )}

      {/* Main Content */}
      {searchingLive && enrichedOpportunities.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-slate-800/90 text-center space-y-2.5">
          <Loader2 className="w-7 h-7 text-cyan-400 animate-spin mx-auto" />
          <h3 className="text-sm font-semibold text-slate-100">
            Loading Live Jobs &amp; Internships for {searchRole}...
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Fetching real open positions matching your chosen career and analyzing required skills against your Digital Twin.
          </p>
        </div>
      ) : enrichedOpportunities.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-200">
            {twin.opportunities.length === 0
              ? 'No Opportunities Loaded Yet'
              : 'No Opportunities Match Current Filters'}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {twin.opportunities.length === 0
              ? 'Click "Find Live Opportunities" above to discover real internships and entry-level roles for your chosen career, or click "Analyze Custom Posting".'
              : 'Clear or adjust your filter controls above.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Opportunity List */}
          <div className="lg:col-span-5 space-y-3">
            {enrichedOpportunities.map(({ opp, missing, overlapScore }) => {
              const isSelected = activeOpp?.id === opp.id;
              const appStatus = twin.applications.find((a) => a.opportunityId === opp.id)?.status;
              return (
                <button
                  key={opp.id}
                  type="button"
                  onClick={() => setSelectedOppId(opp.id)}
                  className={`w-full p-4 rounded-xl text-left border transition-colors space-y-2 ${
                    isSelected
                      ? 'bg-indigo-500/10 border-indigo-500/40'
                      : 'bg-[#0E1525] border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span
                      className={
                        opp.sourceKind === 'sample-demo' ? 'text-amber-300 font-medium' : undefined
                      }
                    >
                      {opp.sourceKind === 'sample-demo'
                        ? 'Sample Template · Demo Mode'
                        : opp.sourceBoard || (opp.groundedFromSearch ? 'Live Feed' : 'Custom Posting')}{' '}
                      · {opp.opportunityType} · {opp.workMode}
                    </span>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {overlapScore}% skill overlap
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-100">{opp.title}</div>
                  <div className="text-xs text-slate-400">
                    {opp.organization} · {opp.location}
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-slate-400">
                      {missing.length > 0
                        ? `Gap: ${missing.slice(0, 2).join(', ')}`
                        : 'Skills matched'}
                    </span>
                    {appStatus && (
                      <span className="text-emerald-400 font-medium">Status: {appStatus}</span>
                    )}
                  </div>
                </button>
              );
            })}

            {twin.opportunitySearchSources.length > 0 && (
              <div className="p-4 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-2 text-xs">
                <div className="font-semibold text-slate-200">Verified Live Posting Links</div>
                <div className="space-y-1.5">
                  {twin.opportunitySearchSources
                    .map((src) => ({ ...src, safeUri: sanitizeExternalUrl(src.uri) }))
                    .filter((src): src is typeof src & { safeUri: string } => Boolean(src.safeUri))
                    .map((src) => (
                      <a
                        key={src.safeUri}
                        href={src.safeUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 text-cyan-400 hover:text-cyan-300 truncate"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Detail & AI Eligibility / Resume / Cover Letter */}
          {activeOpp && activeEntry && (
            <div className="lg:col-span-7 space-y-5">
              <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-100">{activeOpp.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {activeOpp.organization} · {activeOpp.location} · {activeOpp.workMode} ·{' '}
                      {activeOpp.experienceLevel}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-mono text-slate-200">{activeOpp.compensationOrRange}</div>
                    <div className="text-slate-400">{activeOpp.deadlineLabel}</div>
                  </div>
                </div>

                {activeOpp.sourceKind === 'sample-demo' && (
                  <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200">
                    <strong>Sample Demonstration Template:</strong> This is a generic practice template (not a live employer vacancy or real deadline). Click &ldquo;Refresh Live Openings&rdquo; for verified public board postings.
                  </div>
                )}

                {sanitizeExternalUrl(activeOpp.sourceUrl) && (
                  <a
                    href={sanitizeExternalUrl(activeOpp.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    <span>Open Original Posting</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}

                <p className="text-sm text-slate-300 leading-relaxed">{activeOpp.summary}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                  <div>
                    <div className="font-semibold text-emerald-400 mb-1">Your Matched Skills</div>
                    <p className="text-slate-300">
                      {activeEntry.matched.length > 0
                        ? activeEntry.matched.join(' · ')
                        : 'No required skills matched yet'}
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-rose-300 mb-1">Missing Required Skills</div>
                    <p className="text-slate-300">
                      {activeEntry.missing.length > 0
                        ? activeEntry.missing.join(' · ')
                        : 'None — all required skills covered'}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">Eligibility Note:</span>{' '}
                  {activeOpp.eligibilityNote}
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleTrackAction('save')}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>
                      {trackedApp ? `Tracked (${trackedApp.status})` : 'Save Opportunity'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading !== null || trackedApp?.status === 'Applied'}
                    onClick={() => handleTrackAction('apply')}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {trackedApp?.status === 'Applied'
                        ? 'Marked as Applied'
                        : 'Mark as Applied'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                <h4 className="text-sm font-semibold text-slate-100">
                  AI Eligibility, Resume Matcher &amp; Cover Letter Generator
                </h4>

                <div className="space-y-1.5">
                  <label htmlFor="opp-resume" className="block text-xs font-medium text-slate-300">
                    Optional Resume Summary / Highlights
                  </label>
                  <textarea
                    id="opp-resume"
                    rows={3}
                    value={resumeSnippet}
                    onChange={(e) => setResumeSnippet(e.target.value)}
                    placeholder="Paste resume bullets or leave blank to evaluate directly from your Digital Twin..."
                    className="w-full px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={matchLoading}
                    onClick={() => handleRunAiMatch(false)}
                    className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    {matchLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Check AI Eligibility &amp; Resume Fit</span>
                  </button>
                  <button
                    type="button"
                    disabled={matchLoading}
                    onClick={() => handleRunAiMatch(true)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Generate Tailored Cover Letter</span>
                  </button>
                </div>

                {aiAnalysis && (
                  <div className="pt-4 border-t border-slate-800/80 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            aiAnalysis.eligible ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <span className="font-semibold text-slate-100">
                          {aiAnalysis.eligible ? 'Eligible Candidate' : 'Gap Bridge Recommended'} ·{' '}
                          {aiAnalysis.eligibilityVerdict}
                        </span>
                      </div>
                      <span className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                        {aiAnalysis.matchScore}% Fit
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <div className="font-semibold text-slate-300 mb-1">Matching Reasons</div>
                        <ul className="space-y-1 text-slate-400">
                          {aiAnalysis.matchingReasons.map((r) => (
                            <li key={r}>· {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-300 mb-1">Resume Tailoring Tips</div>
                        <ul className="space-y-1 text-slate-400">
                          {aiAnalysis.resumeTips.map((t) => (
                            <li key={t}>· {t}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {aiAnalysis.coverLetterDraft && (
                      <div className="space-y-2 pt-2 border-t border-slate-800/70">
                        <div className="text-xs font-semibold text-cyan-300">
                          Tailored Cover Letter Draft
                        </div>
                        <pre className="p-4 rounded-lg bg-[#070B14] border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                          {aiAnalysis.coverLetterDraft}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Company & Industry Insights */}
              {(() => {
                const companyReport =
                  twin.companyInsights?.[activeOpp.id] ||
                  twin.companyInsights?.[`${activeOpp.organization}::${activeOpp.title}`];
                return (
                  <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-cyan-400 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Company &amp; Industry Intelligence</span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-100">
                          Insights for {activeOpp.organization} · {activeOpp.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        disabled={insightLoading}
                        onClick={handleGenerateCompanyInsights}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-xs font-semibold text-slate-100 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {insightLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {companyReport ? 'Refresh Company Insights' : 'Load Company & Industry Insights'}
                        </span>
                      </button>
                    </div>

                    {companyReport && (
                      <div className="pt-3 border-t border-slate-800/80 space-y-3 text-xs">
                        <p className="text-slate-300 leading-relaxed">{companyReport.demandOutlook}</p>
                        <div className="text-cyan-300 font-medium">
                          Compensation Benchmark: {companyReport.compensationBenchmark}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <div className="font-semibold text-slate-200 mb-1">
                              Core Stack &amp; Priorities
                            </div>
                            <ul className="space-y-1 text-slate-400">
                              {companyReport.keyTechStack.map((item) => (
                                <li key={item}>· {item}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="font-semibold text-slate-200 mb-1">
                              Interview Focus &amp; Hiring Bar
                            </div>
                            <ul className="space-y-1 text-slate-400">
                              {companyReport.interviewFocus.map((sig) => (
                                <li key={sig}>· {sig}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800">
                          <div className="font-semibold text-indigo-300 mb-1">
                            Interview Prep Tips for {companyReport.companyOrSector}
                          </div>
                          <ul className="space-y-1 text-slate-300">
                            {companyReport.preparationTips.map((tip) => (
                              <li key={tip}>· {tip}</li>
                            ))}
                          </ul>
                        </div>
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
