import type { OpportunityItem, WorkMode } from '../src/types/skillora.ts';

export interface RawLivePosting {
  id: string;
  title: string;
  organization: string;
  location: string;
  workMode: Exclude<WorkMode, 'Any'>;
  rawType: string;
  seniorityHints: string[];
  tags: string[];
  compensationOrRange: string;
  publishedLabel: string;
  sourceUrl: string;
  sourceBoard: 'Remotive' | 'Arbeitnow' | 'Jobicy' | 'Himalayas' | 'RemoteOK';
  cleanSnippet: string;
}

const CAREER_SYNONYMS: Record<string, string[]> = {
  ai: ['ai', 'artificial intelligence', 'machine learning', 'ml', 'llm', 'genai', 'nlp', 'deep learning', 'python', 'pytorch', 'tensorflow', 'data science'],
  ml: ['machine learning', 'ml', 'ai', 'deep learning', 'python', 'pytorch', 'data scientist'],
  software: ['software', 'developer', 'engineer', 'fullstack', 'full-stack', 'full stack', 'backend', 'frontend', 'web', 'typescript', 'javascript', 'react', 'node', 'java', 'python', 'api'],
  developer: ['developer', 'software', 'engineer', 'fullstack', 'backend', 'frontend', 'web', 'typescript', 'react', 'python', 'java'],
  data: ['data', 'analytics', 'analyst', 'scientist', 'sql', 'python', 'bi', 'tableau', 'power bi', 'etl', 'spark', 'warehouse'],
  cybersecurity: ['security', 'cybersecurity', 'infosec', 'soc', 'appsec', 'devsecops', 'vulnerability', 'siem', 'iam', 'penetration', 'network security'],
  security: ['security', 'cybersecurity', 'infosec', 'soc', 'appsec', 'devsecops', 'cloud security'],
  cloud: ['cloud', 'aws', 'azure', 'gcp', 'devops', 'sre', 'kubernetes', 'docker', 'terraform', 'infrastructure', 'linux', 'ci/cd'],
  devops: ['devops', 'cloud', 'sre', 'kubernetes', 'docker', 'terraform', 'aws', 'ci/cd'],
  ui: ['ui', 'ux', 'product design', 'designer', 'figma', 'user experience', 'user interface', 'wireframe', 'design system'],
  ux: ['ux', 'ui', 'product design', 'designer', 'figma', 'user research', 'usability', 'prototyping'],
  designer: ['designer', 'ui', 'ux', 'product design', 'figma', 'visual design'],
  product: ['product manager', 'product', 'roadmap', 'agile', 'user research'],
  mobile: ['mobile', 'ios', 'android', 'react native', 'flutter', 'swift', 'kotlin'],
  qa: ['qa', 'quality assurance', 'test', 'testing', 'automation', 'selenium', 'playwright'],
};

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/â\x80\x93|â€“/g, '–')
    .replace(/â\x80\x94|â€”/g, '—')
    .replace(/â\x80\x99|â€™/g, "'")
    .replace(/â\x80\x9c|â€œ|â\x80\x9d|â€/g, '"')
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8217;|&#039;|&rsquo;|&apos;/gi, "'")
    .replace(/&quot;|&#34;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildKeywordsForRole(role: string): string[] {
  const tokens = role
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !['and', 'the', 'for', 'with', 'entry', 'level', 'junior'].includes(t));

  const expanded = new Set<string>(tokens);
  for (const tok of tokens) {
    const syns = CAREER_SYNONYMS[tok];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

function formatDateLabel(rawDate?: string | number): string {
  if (!rawDate) return 'Active listing';
  try {
    const dt =
      typeof rawDate === 'number'
        ? new Date(rawDate > 1e12 ? rawDate : rawDate * 1000)
        : new Date(rawDate);
    if (Number.isNaN(dt.getTime())) return 'Active listing';
    return `Posted ${dt.toISOString().slice(0, 10)}`;
  } catch {
    return 'Active listing';
  }
}

function inferWorkMode(text: string, isRemoteFlag?: boolean): Exclude<WorkMode, 'Any'> {
  const low = text.toLowerCase();
  if (isRemoteFlag === true || low.includes('remote') || low.includes('worldwide') || low.includes('anywhere')) {
    if (low.includes('hybrid')) return 'Hybrid';
    return 'Remote';
  }
  if (low.includes('hybrid')) return 'Hybrid';
  if (isRemoteFlag === false) return 'On-site';
  return 'Hybrid';
}

async function fetchRemotive(role: string, includeInternQuery: boolean): Promise<RawLivePosting[]> {
  const searchKeyword = role
    .split(/[/,&]+/)[0]
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');
  const urls = [
    `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(searchKeyword)}&limit=35`,
    `https://remotive.com/api/remote-jobs?limit=35`,
    ...(includeInternQuery
      ? ['https://remotive.com/api/remote-jobs?search=intern&limit=25']
      : []),
  ];

  const results = await Promise.allSettled(
    urls.map(async (u) => {
      const res = await fetch(u, {
        headers: { 'User-Agent': 'SkilloraApp/1.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        jobs?: Array<{
          id?: number;
          url?: string;
          title?: string;
          company_name?: string;
          category?: string;
          tags?: string[];
          job_type?: string;
          publication_date?: string;
          candidate_required_location?: string;
          salary?: string;
          description?: string;
        }>;
      };
      return data.jobs ?? [];
    })
  );

  const merged: RawLivePosting[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const j of r.value) {
      if (!j.title || !j.company_name || !j.url) continue;
      merged.push({
        id: `rem-${j.id ?? j.title}`,
        title: stripHtml(j.title),
        organization: stripHtml(j.company_name),
        location: j.candidate_required_location?.trim() || 'Remote / Worldwide',
        workMode: 'Remote',
        rawType: j.job_type || 'full_time',
        seniorityHints: [j.title, j.job_type || ''],
        tags: [...(j.tags ?? []), j.category ?? ''].filter(Boolean).slice(0, 10),
        compensationOrRange: j.salary?.trim() || 'See official posting',
        publishedLabel: formatDateLabel(j.publication_date),
        sourceUrl: j.url,
        sourceBoard: 'Remotive',
        cleanSnippet: stripHtml(j.description || '').slice(0, 460),
      });
    }
  }
  return merged;
}

async function fetchArbeitnow(): Promise<RawLivePosting[]> {
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      headers: { 'User-Agent': 'SkilloraApp/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        slug?: string;
        company_name?: string;
        title?: string;
        description?: string;
        remote?: boolean;
        url?: string;
        tags?: string[];
        job_types?: string[];
        location?: string;
        created_at?: number;
      }>;
    };
    return (data.data ?? [])
      .filter((j) => j.title && j.company_name && j.url)
      .slice(0, 160)
      .map((j) => ({
        id: `arb-${j.slug ?? j.title}`,
        title: j.title!.trim(),
        organization: j.company_name!.trim(),
        location: j.location?.trim() || (j.remote ? 'Remote' : 'Europe / On-site'),
        workMode: inferWorkMode(`${j.location || ''} ${j.title || ''}`, j.remote),
        rawType: (j.job_types ?? []).join(' '),
        seniorityHints: [j.title!, ...(j.job_types ?? [])],
        tags: (j.tags ?? []).slice(0, 10),
        compensationOrRange: 'See official posting',
        publishedLabel: formatDateLabel(j.created_at),
        sourceUrl: j.url!,
        sourceBoard: 'Arbeitnow',
        cleanSnippet: stripHtml(j.description || '').slice(0, 460),
      }));
  } catch {
    return [];
  }
}

async function fetchJobicy(role: string): Promise<RawLivePosting[]> {
  const tag = role.toLowerCase().includes('data')
    ? 'data-science'
    : role.toLowerCase().includes('design') || role.toLowerCase().includes('ui')
      ? 'design'
      : 'dev';
  const urls = [
    `https://jobicy.com/api/v2/remote-jobs?count=35&tag=${encodeURIComponent(tag)}`,
    `https://jobicy.com/api/v2/remote-jobs?count=35`,
  ];
  const results = await Promise.allSettled(
    urls.map(async (u) => {
      const res = await fetch(u, {
        headers: { 'User-Agent': 'SkilloraApp/1.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        jobs?: Array<{
          id?: number;
          url?: string;
          jobTitle?: string;
          companyName?: string;
          jobIndustry?: string[];
          jobType?: string[];
          jobGeo?: string;
          jobLevel?: string;
          jobExcerpt?: string;
          pubDate?: string;
          annualSalaryMin?: string;
          annualSalaryMax?: string;
          salaryCurrency?: string;
        }>;
      };
      return data.jobs ?? [];
    })
  );

  const out: RawLivePosting[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const j of r.value) {
      if (!j.jobTitle || !j.companyName || !j.url) continue;
      const sal =
        j.annualSalaryMin && j.annualSalaryMax
          ? `${j.salaryCurrency || 'USD'} ${j.annualSalaryMin}–${j.annualSalaryMax}/yr`
          : 'See official posting';
      out.push({
        id: `jbc-${j.id ?? j.jobTitle}`,
        title: stripHtml(j.jobTitle),
        organization: j.companyName.trim(),
        location: j.jobGeo?.trim() || 'Remote',
        workMode: 'Remote',
        rawType: (j.jobType ?? []).join(' '),
        seniorityHints: [j.jobLevel ?? '', j.jobTitle],
        tags: [...(j.jobIndustry ?? []), j.jobLevel ?? ''].filter(Boolean).slice(0, 8),
        compensationOrRange: sal,
        publishedLabel: formatDateLabel(j.pubDate),
        sourceUrl: j.url,
        sourceBoard: 'Jobicy',
        cleanSnippet: stripHtml(j.jobExcerpt || '').slice(0, 460),
      });
    }
  }
  return out;
}

async function fetchHimalayas(): Promise<RawLivePosting[]> {
  try {
    const res = await fetch('https://himalayas.app/jobs/api?limit=50', {
      headers: { 'User-Agent': 'SkilloraApp/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        title?: string;
        excerpt?: string;
        description?: string;
        companyName?: string;
        employmentType?: string;
        minSalary?: number;
        maxSalary?: number;
        currency?: string;
        seniority?: string[];
        locationRestrictions?: string[];
        categories?: string[];
        pubDate?: number;
        applicationLink?: string;
        guid?: string;
      }>;
    };
    return (data.jobs ?? [])
      .filter((j) => j.title && j.companyName && (j.applicationLink || j.guid))
      .map((j, idx) => {
        const sal =
          j.minSalary && j.maxSalary
            ? `${j.currency || 'USD'} ${j.minSalary.toLocaleString()}–${j.maxSalary.toLocaleString()}`
            : 'See official posting';
        return {
          id: `him-${idx}-${j.title}`,
          title: j.title!.trim(),
          organization: j.companyName!.trim(),
          location: j.locationRestrictions?.length
            ? j.locationRestrictions.slice(0, 2).join(', ')
            : 'Remote / Worldwide',
          workMode: 'Remote',
          rawType: j.employmentType || 'Full Time',
          seniorityHints: [...(j.seniority ?? []), j.title!],
          tags: (j.categories ?? []).slice(0, 8),
          compensationOrRange: sal,
          publishedLabel: formatDateLabel(j.pubDate),
          sourceUrl: j.applicationLink || j.guid!,
          sourceBoard: 'Himalayas',
          cleanSnippet: stripHtml(j.excerpt || j.description || '').slice(0, 460),
        };
      });
  } catch {
    return [];
  }
}

async function fetchRemoteOk(): Promise<RawLivePosting[]> {
  try {
    const res = await fetch('https://remoteok.com/api', {
      headers: { 'User-Agent': 'SkilloraApp/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const raw = (await res.json()) as Array<{
      id?: string;
      position?: string;
      company?: string;
      tags?: string[];
      description?: string;
      location?: string;
      salary_min?: number;
      salary_max?: number;
      url?: string;
      date?: string;
    }>;
    if (!Array.isArray(raw)) return [];
    return raw
      .slice(1, 60)
      .filter((j) => j.position && j.company && j.url)
      .map((j) => {
        const sal =
          j.salary_min && j.salary_max
            ? `USD ${j.salary_min.toLocaleString()}–${j.salary_max.toLocaleString()}/yr`
            : 'See official posting';
        return {
          id: `rok-${j.id ?? j.position}`,
          title: stripHtml(j.position!),
          organization: stripHtml(j.company!),
          location: j.location?.trim() || 'Remote / Worldwide',
          workMode: 'Remote',
          rawType: 'Full-Time',
          seniorityHints: [j.position!],
          tags: (j.tags ?? []).slice(0, 10),
          compensationOrRange: sal,
          publishedLabel: formatDateLabel(j.date),
          sourceUrl: j.url!,
          sourceBoard: 'RemoteOK',
          cleanSnippet: stripHtml(j.description || '').slice(0, 460),
        };
      });
  } catch {
    return [];
  }
}

export async function fetchLivePostingsForCareer(params: {
  role: string;
  opportunityType?: 'Internship' | 'Fresher Job' | 'Entry-Level Job' | 'All';
  location?: string;
  workMode?: string;
  studentSkills?: string[];
  limit?: number;
}): Promise<RawLivePosting[]> {
  const {
    role,
    opportunityType = 'All',
    location = '',
    workMode = 'Any',
    studentSkills = [],
    limit = 8,
  } = params;

  const isInternReq = opportunityType === 'Internship';
  const isEntryReq = opportunityType === 'Fresher Job' || opportunityType === 'Entry-Level Job';

  const [remotive, arbeitnow, jobicy, himalayas, remoteOk] = await Promise.all([
    fetchRemotive(role, isInternReq || opportunityType === 'All'),
    fetchArbeitnow(),
    fetchJobicy(role),
    fetchHimalayas(),
    fetchRemoteOk(),
  ]);

  const combined = [...remotive, ...arbeitnow, ...jobicy, ...himalayas, ...remoteOk];

  // Deduplicate by title + organization
  const seen = new Set<string>();
  const unique: RawLivePosting[] = [];
  for (const item of combined) {
    const key = `${item.title.toLowerCase()}::${item.organization.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  const roleKeywords = buildKeywordsForRole(role);
  const directRoleWords = role
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((w) => w.length >= 2);
  const lowerSkills = studentSkills.map((s) => s.toLowerCase());
  const locQuery = location.trim().toLowerCase();

  const scored = unique.map((item) => {
    const titleLow = item.title.toLowerCase();
    const tagsLow = item.tags.join(' ').toLowerCase();
    const snippetLow = item.cleanSnippet.toLowerCase();
    const fullBlob = `${titleLow} ${tagsLow} ${item.rawType.toLowerCase()} ${item.seniorityHints.join(' ').toLowerCase()} ${snippetLow}`;

    let score = 0;

    // 1. Direct career title match (highest priority)
    for (const w of directRoleWords) {
      if (titleLow.includes(w)) score += 26;
      else if (tagsLow.includes(w)) score += 14;
      else if (snippetLow.includes(w)) score += 5;
    }

    // 2. Career synonym match
    let synMatches = 0;
    for (const syn of roleKeywords) {
      if (titleLow.includes(syn)) {
        score += 16;
        synMatches += 1;
      } else if (tagsLow.includes(syn)) {
        score += 9;
        synMatches += 1;
      } else if (snippetLow.includes(syn)) {
        score += 3;
      }
    }

    // 3. Student skill overlap
    for (const sk of lowerSkills) {
      if (fullBlob.includes(sk)) score += 6;
    }

    // 4. Opportunity type & seniority alignment (strongly favor interns/entry over senior roles)
    const looksIntern = /\b(intern|internship|working student|werkstudent|praktikum|trainee|co-op|apprentice)\b/i.test(
      `${item.title} ${item.rawType} ${item.seniorityHints.join(' ')}`
    );
    const looksEntry = /\b(junior|jr\.?|entry|graduate|fresher|associate|early career)\b/i.test(
      `${item.title} ${item.seniorityHints.join(' ')}`
    );
    const looksSeniorOrLead = /\b(senior|sr\.?|principal|staff|director|vp|head of|lead|expert|manager|architect)\b/i.test(
      `${item.title} ${item.seniorityHints.join(' ')}`
    );

    if (isInternReq) {
      if (looksIntern) score += 85;
      else if (looksEntry) score += 20;
      else if (looksSeniorOrLead) score -= 80;
    } else if (isEntryReq) {
      if (looksEntry) score += 65;
      else if (looksIntern) score += 25;
      else if (looksSeniorOrLead) score -= 65;
    } else {
      if (looksIntern || looksEntry) score += 45;
      if (looksSeniorOrLead && !looksIntern && !looksEntry) score -= 35;
    }

    // 5. Work mode filter boost/penalty
    if (workMode && workMode !== 'Any') {
      if (item.workMode.toLowerCase() === workMode.toLowerCase()) score += 15;
      else score -= 12;
    }

    // 6. Location alignment
    if (locQuery && locQuery !== 'remote' && locQuery !== 'any' && locQuery !== 'worldwide') {
      const locLow = item.location.toLowerCase();
      if (locLow.includes(locQuery)) score += 22;
      else if (locLow.includes('worldwide') || locLow.includes('anywhere') || locLow.includes('global')) score += 6;
    }

    // Must have at least some role relevance unless pool is sparse
    const hasCareerFit =
      directRoleWords.some((w) => titleLow.includes(w) || tagsLow.includes(w)) || synMatches > 0;

    return { item, score, hasCareerFit };
  });

  const relevant = scored
    .filter((x) => x.hasCareerFit && x.score > 10)
    .sort((a, b) => b.score - a.score);

  const pool =
    relevant.length >= 4
      ? relevant
      : scored.sort((a, b) => b.score - a.score);

  // Pick a diverse mix across boards when possible
  const selected: RawLivePosting[] = [];
  for (const entry of pool) {
    if (selected.length >= limit) break;
    selected.push(entry.item);
  }
  return selected;
}

export function buildFallbackOpportunityFromRaw(
  raw: RawLivePosting,
  targetRole: string
): OpportunityItem {
  const looksIntern = /\b(intern|internship|working student|werkstudent|trainee|co-op|apprentice)\b/i.test(
    `${raw.title} ${raw.rawType} ${raw.seniorityHints.join(' ')}`
  );
  const looksJunior = /\b(junior|jr\.?|entry|graduate|fresher|associate)\b/i.test(raw.title);
  return {
    id: `opp-live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: raw.title,
    organization: raw.organization,
    opportunityType: looksIntern ? 'Internship' : looksJunior ? 'Fresher Job' : 'Entry-Level Job',
    category: targetRole,
    location: raw.location,
    workMode: raw.workMode,
    experienceLevel: looksIntern || looksJunior ? 'Beginner' : 'Intermediate',
    requiredSkills: raw.tags.slice(0, 5),
    preferredSkills: raw.tags.slice(5, 8),
    compensationOrRange: raw.compensationOrRange,
    deadlineLabel: raw.publishedLabel,
    summary: raw.cleanSnippet || `${raw.title} opening at ${raw.organization}.`,
    eligibilityNote: `Live ${raw.sourceBoard} listing — review official posting link for full eligibility criteria.`,
    sourceUrl: raw.sourceUrl,
    sourceBoard: raw.sourceBoard,
    sourceKind: 'live-board',
    groundedFromSearch: true,
  };
}
