import type {
  ChallengeEvaluation,
  ChallengeItem,
  CoverLetterRecord,
  DiscoveryInteractiveResponse,
  DiscoveryQaTurn,
  DiscoveryResult,
  ExperienceLevel,
  GeneratedResumeDraft,
  InterviewEvaluation,
  InterviewRoundType,
  LabProject,
  LearningRoadmap,
  NextBestAction,
  OpportunityItem,
  OpportunityMatchAnalysis,
  PeerProfile,
  PortfolioProfile,
  ProjectGuideEntry,
  ProjectSuggestionItem,
  ResumeJobMatchResult,
  ResumeProfile,
  RoadmapPracticeSession,
  SimulationResult,
  SkillGapReport,
  StudentTwin,
  TeamFormationProposal,
} from '../src/types/skillora.ts';

function getRoleCoreSkills(role: string): string[] {
  const low = role.toLowerCase();
  if (low.includes('data scientist') || low.includes('data analyst')) {
    return ['Python', 'SQL', 'Statistics', 'Machine Learning', 'Pandas', 'Data Visualization'];
  }
  if (low.includes('cloud') || low.includes('devops') || low.includes('mlops')) {
    return ['Docker', 'AWS', 'CI/CD', 'Linux', 'Python', 'Monitoring & Observability'];
  }
  if (low.includes('design') || low.includes('ui') || low.includes('ux')) {
    return ['Figma', 'Design Systems', 'Prototyping', 'User Research', 'Accessibility', 'HTML/CSS'];
  }
  if (low.includes('cyber') || low.includes('security')) {
    return ['Network Security', 'Linux', 'Python', 'IAM & Auth', 'Vulnerability Assessment', 'SIEM'];
  }
  if (low.includes('software') || low.includes('backend') || low.includes('full-stack') || low.includes('frontend')) {
    return ['TypeScript', 'Python', 'SQL', 'REST APIs', 'Git', 'Automated Testing'];
  }
  return ['Python', 'LLM Prompting', 'Machine Learning', 'REST APIs', 'PyTorch', 'Docker'];
}

function getStudentSkillLookup(twin: StudentTwin): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of twin.skills) {
    map.set(s.name.toLowerCase(), s.level);
  }
  return map;
}

function scoreSkillOverlap(studentMap: Map<string, number>, skill: string): number {
  const exact = studentMap.get(skill.toLowerCase());
  if (exact !== undefined) return exact;
  const low = skill.toLowerCase();
  for (const [k, val] of studentMap.entries()) {
    if (k.includes(low) || low.includes(k)) return val;
  }
  return 0;
}

// 1. Discovery Fallback
export function fallbackDiscoveryResult(
  twin: StudentTwin,
  input: {
    interestedRoles?: string[];
    roleMotivation?: string;
    workStyle: string;
    problemPreference: string;
    teamPreference: string;
    favoriteTopics: string;
    resumeOrProjectNotes: string;
  }
): DiscoveryResult {
  const rolesInput = (input.interestedRoles ?? []).map((r) => r.trim()).filter(Boolean);
  const roles =
    rolesInput.length > 0
      ? rolesInput.slice(0, 4)
      : [twin.careerGoal || 'AI Engineer', 'Software Developer', 'Data Scientist', 'Cloud Engineer'];
  while (roles.length < 3) {
    const candidate = ['Software Developer', 'Data Scientist', 'MLOps Engineer'].find(
      (r) => !roles.some((x) => x.toLowerCase() === r.toLowerCase())
    );
    if (!candidate) break;
    roles.push(candidate);
  }

  const skillMap = getStudentSkillLookup(twin);
  const topSkills = twin.skills
    .slice()
    .sort((a, b) => b.level - a.level)
    .slice(0, 4)
    .map((s) => s.name);

  const recommendations = roles.map((role, idx) => {
    const coreSkills = getRoleCoreSkills(role);
    const matched = coreSkills.filter((c) => scoreSkillOverlap(skillMap, c) >= 45);
    const rawScore = Math.round(74 + (matched.length / coreSkills.length) * 20 - idx * 4);
    const matchScore = Math.max(66, Math.min(95, rawScore));

    return {
      role,
      matchScore,
      fitSummary: `${matchScore}% fit based on your ${input.problemPreference || 'applied problem-solving'} orientation and current foundation in ${matched.join(', ') || topSkills.join(', ') || 'computing fundamentals'}.`,
      whyRecommended: [
        `Matches your stated preference for ${input.workStyle || 'hands-on building'} and ${input.favoriteTopics || role}.`,
        matched.length > 0
          ? `Directly leverages your verified strengths in ${matched.join(', ')}.`
          : `Offers a clear entry ramp starting from your existing ${twin.degree || 'academic'} foundation.`,
      ],
      coreSkills,
      entryOutlook: `Active internship and entry-level hiring for ${role} candidates who pair core fundamentals with 1–2 evaluated projects.`,
      roadmapPhases: [
        {
          phase: 'Weeks 1–3',
          focus: `Core ${coreSkills.slice(0, 2).join(' & ')} Drills`,
          outcome: `Verify baseline competence via 2 adaptive challenges`,
        },
        {
          phase: 'Weeks 4–6',
          focus: `Applied ${role} Project Lab Build`,
          outcome: `Ship an evaluated portfolio artifact with automated tests`,
        },
        {
          phase: 'Weeks 7–9',
          focus: `Tailored Resume, Applications & Mock Interviews`,
          outcome: `Ready for live internships and entry-level technical rounds`,
        },
      ],
    };
  });

  const sortedRecs = recommendations.sort((a, b) => b.matchScore - a.matchScore);
  const weakAreas = twin.skillGapReport?.missingSkills.map((m) => m.skill).slice(0, 3) ?? [
    'Production Deployment & Docker',
    'System Testing & Benchmarking',
  ];

  return {
    completedAt: new Date().toISOString(),
    mode: 'clear-role-assessment',
    selectedRolesAnalyzed: rolesInput,
    personalityArchetype:
      input.problemPreference.toLowerCase().includes('design') || input.favoriteTopics.toLowerCase().includes('ux')
        ? 'Human-Centered Product Builder'
        : 'Systems-Minded Applied Engineer',
    strengths: [
      `Consistent initiative in ${topSkills.slice(0, 2).join(' & ') || 'technical problem solving'}`,
      `Clear direction toward ${roles[0]} aligned with ${input.workStyle || 'iterative execution'}`,
      `Collaborative orientation (${input.teamPreference || 'balanced team & solo ownership'})`,
    ],
    weaknesses: [
      `Gaps to close next: ${weakAreas.join(', ')}`,
      'Need deeper quantified metrics across resume bullets and interview walkthroughs',
    ],
    growthAreas: [
      ...weakAreas,
      'End-to-end testing & reproducible deployment',
    ].slice(0, 4),
    interestClusters: (input.favoriteTopics || twin.interests.join(', ') || 'Applied AI, Backend Engineering')
      .split(/[,;/]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 4),
    interestAptitudeAnalysis: `Your interest in ${input.favoriteTopics || twin.careerGoal} pairs strongly with ${input.problemPreference || 'structured problem decomposition'}. Focusing on ${sortedRecs[0]?.role || twin.careerGoal} lets you turn existing skills into measurable project proof quickly.`,
    technicalAbilitySummary: `Current verified baseline spans ${topSkills.join(', ') || 'programming fundamentals'}, with immediate upside by closing ${weakAreas[0]}.`,
    nonTechnicalAbilitySummary: `Demonstrates structured written reflection (${input.roleMotivation ? 'clear motivation' : 'goal-oriented'}), adaptable collaboration (${input.teamPreference}), and readiness for technical walkthroughs.`,
    resumeInsights: input.resumeOrProjectNotes?.trim()
      ? `Captured project/resume context ("${input.resumeOrProjectNotes.trim().slice(0, 110)}...") and mapped it directly into your top role recommendations.`
      : 'Pair your upcoming Project Lab builds with concise README benchmarks so recruiters see concrete evidence.',
    recommendations: sortedRecs,
  };
}

// 1B. Interactive Question Fallback
const INTERACTIVE_QUESTIONS: Array<{ question: string; quickOptions: string[] }> = [
  {
    question: 'When you finish a tough project or class assignment, which part gave you the biggest spark of energy?',
    quickOptions: [
      'Making smart algorithms or AI models work on real data',
      'Designing clean interfaces and intuitive user journeys',
      'Building fast backend APIs and reliable infrastructure',
      'Analyzing numbers to uncover clear insights and decisions',
    ],
  },
  {
    question: 'Imagine you have one free weekend to build anything with zero grade pressure. What sounds most exciting?',
    quickOptions: [
      'An AI study or coding assistant powered by language models',
      'A sleek web app or interactive portfolio tool for students',
      'An automated cloud pipeline or security scanner',
      'An interactive dashboard visualizing real-world trends',
    ],
  },
  {
    question: 'How do you naturally prefer to solve an unfamiliar problem when stuck?',
    quickOptions: [
      'Break it into code experiments and inspect outputs step by step',
      'Sketch flows, compare examples, and refine user experience',
      'Read documentation, trace system logs, and harden edge cases',
      'Look at patterns in data and test hypotheses systematically',
    ],
  },
  {
    question: 'What kind of team impact feels most rewarding to you?',
    quickOptions: [
      'Shipping intelligent automation that saves hours of manual effort',
      'Crafting products classmates immediately love using',
      'Keeping services scalable, fast, and rock-solid under load',
      'Explaining complex findings so teams make better choices',
    ],
  },
  {
    question: 'Looking 6 months ahead, which milestone would make you proudest?',
    quickOptions: [
      'Deploying an evaluated AI/ML application used by real people',
      'Leading full-stack architecture at a campus or national hackathon',
      'Earning a cloud/security credential and shipping production code',
      'Publishing a data-driven case study that wins an internship',
    ],
  },
];

export function fallbackInteractiveQuestion(history: DiscoveryQaTurn[]): DiscoveryInteractiveResponse {
  const userAnswersCount = history.filter((t) => t.role === 'user').length;
  const nextNumber = userAnswersCount + 1;
  const template = INTERACTIVE_QUESTIONS[(nextNumber - 1) % INTERACTIVE_QUESTIONS.length];

  const lastAnswer = [...history].reverse().find((t) => t.role === 'user')?.content;
  const prefix =
    lastAnswer && nextNumber > 1
      ? `Building on "${lastAnswer.slice(0, 60)}${lastAnswer.length > 60 ? '...' : ''}" — `
      : '';

  return {
    question: `${prefix}${template.question}`,
    quickOptions: template.quickOptions,
    questionNumber: nextNumber,
    readyToSynthesize: userAnswersCount >= 3,
  };
}

// 1C. Interactive Synthesis Fallback
export function fallbackInteractiveSynthesis(
  twin: StudentTwin,
  history: DiscoveryQaTurn[]
): DiscoveryResult {
  const userText = history
    .filter((t) => t.role === 'user')
    .map((t) => t.content)
    .join(' ')
    .toLowerCase();

  const candidates: Array<{ role: string; keywords: string[]; desc: string; outlook: string }> = [
    {
      role: 'AI Engineer',
      keywords: ['ai', 'model', 'llm', 'algorithm', 'intelligent', 'automation', 'data', 'python'],
      desc: 'Builds applied LLM workflows, retrieval systems, and evaluation-backed AI services.',
      outlook: 'High internship and early-career demand across AI startups and product teams.',
    },
    {
      role: 'Software Developer',
      keywords: ['backend', 'api', 'full-stack', 'code', 'web', 'architecture', 'hackathon', 'app'],
      desc: 'Designs reliable APIs, interactive web products, and scalable application logic.',
      outlook: 'Broadest volume of internships, fresher jobs, and graduate engineering programs.',
    },
    {
      role: 'UI/UX Product Engineer',
      keywords: ['design', 'interface', 'user', 'sketch', 'sleek', 'experience', 'ux', 'frontend'],
      desc: 'Blends visual interaction design with modern frontend implementation.',
      outlook: 'Growing demand for engineers who bridge Figma craft and React/TypeScript code.',
    },
    {
      role: 'Data Scientist',
      keywords: ['data', 'numbers', 'insight', 'dashboard', 'hypothesis', 'trend', 'analytics'],
      desc: 'Turns noisy datasets into predictive models, experiments, and strategic insights.',
      outlook: 'Strong opportunities for candidates showcasing end-to-end analytical notebooks.',
    },
    {
      role: 'Cloud & DevOps Engineer',
      keywords: ['cloud', 'infrastructure', 'security', 'pipeline', 'logs', 'scalable', 'docker'],
      desc: 'Automates deployments, container orchestration, reliability, and cloud security.',
      outlook: 'Consistent demand for cloud-certified builders who know Docker and CI/CD.',
    },
  ];

  const scored = candidates
    .map((c, idx) => {
      const hits = c.keywords.filter((k) => userText.includes(k)).length;
      const goalBoost = twin.careerGoal.toLowerCase().includes(c.role.split(' ')[0].toLowerCase()) ? 6 : 0;
      const matchScore = Math.min(94, Math.max(70, 76 + hits * 4 + goalBoost - idx));
      return { ...c, matchScore };
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 4);

  return {
    completedAt: new Date().toISOString(),
    mode: 'stuck-interactive',
    personalityArchetype: 'Curiosity-Driven Builder & Problem Solver',
    strengths: [
      'Hands-on learning mindset grounded in real experimentation',
      'Clear instinct for connecting technical craft with real-world impact',
      `Existing momentum in ${twin.skills.slice(0, 3).map((s) => s.name).join(', ') || 'core computing skills'}`,
    ],
    growthAreas: [
      'Verify top 2 target skills through timed Skill Intelligence challenges',
      'Build one evaluated flagship project aligned with your #1 career path',
      'Practice concise technical storytelling in Mock Interview Studio',
    ],
    interestClusters: scored.slice(0, 3).map((s) => s.role),
    resumeInsights: `From your ${history.filter((t) => t.role === 'user').length} discovery responses, you gravitate toward ${scored[0].role} and ${scored[1].role} work—combining practical building with measurable problem-solving.`,
    recommendations: scored.map((item) => ({
      role: item.role,
      matchScore: item.matchScore,
      fitSummary: item.desc,
      whyRecommended: [
        `Directly aligns with your interactive Q&A themes around ${item.role.toLowerCase()} workflows`,
        'Provides a realistic 90-day path from your current Digital Twin skills to internship readiness',
      ],
      coreSkills: getRoleCoreSkills(item.role),
      entryOutlook: item.outlook,
      roadmapPhases: [
        { phase: 'Weeks 1–3', focus: 'Foundation Drills', outcome: 'Pass 2 baseline skill checks' },
        { phase: 'Weeks 4–6', focus: 'Guided Project Lab', outcome: 'Ship an evaluated build' },
        { phase: 'Weeks 7–10', focus: 'Opportunities & Interviews', outcome: 'Submit tailored applications' },
      ],
    })),
  };
}

// 2. Simulation Fallback
export function fallbackSimulationResult(
  twin: StudentTwin,
  input: { careersToCompare: string[]; weeklyHours: number; whatIfFocus: string }
): SimulationResult {
  const careers = input.careersToCompare.length > 0 ? input.careersToCompare : [twin.careerGoal];
  const skillMap = getStudentSkillLookup(twin);
  const hours = Math.max(4, input.weeklyHours || twin.weeklyStudyHours || 12);

  const paths = careers.map((career) => {
    const reqs = getRoleCoreSkills(career);
    const missing = reqs.filter((r) => scoreSkillOverlap(skillMap, r) < 60);
    const baseMonths = Math.max(2, Math.ceil((missing.length * 24 + 28) / Math.max(6, hours)));
    const delta = Math.min(28, 10 + missing.length * 4);

    return {
      careerTitle: career,
      estimatedMonthsToReady: baseMonths,
      readinessDelta: delta,
      requiredSkills: reqs,
      missingSkills: missing.length > 0 ? missing : ['Production System Testing'],
      learningEffortBreakdown: `Approx. ${baseMonths * hours * 4} total study hours (${hours} hrs/wk): 45% hands-on projects · 35% coding & technical drills · 20% mock interviews (${input.whatIfFocus || 'balanced pacing'}).`,
      alternativeCareers:
        career.toLowerCase().includes('ai')
          ? ['MLOps Engineer', 'Applied ML Developer']
          : ['Platform Engineer', 'Full-Stack Developer'],
      milestones: [
        {
          stage: 'Phase 1',
          timeframe: 'Weeks 1–3',
          focus: `Close primary gap in ${missing[0] || reqs[0]}`,
          outcome: 'Verify baseline via adaptive challenge (>= 75%)',
        },
        {
          stage: 'Phase 2',
          timeframe: `Weeks 4–${Math.max(6, baseMonths * 2)}`,
          focus: `Build & evaluate an applied ${career} Project Lab capstone`,
          outcome: 'Earn evaluated project proof & generate GitHub README',
        },
        {
          stage: 'Phase 3',
          timeframe: `Weeks ${Math.max(7, baseMonths * 2 + 1)}–${baseMonths * 4}`,
          focus: 'Tailor resume ATS keywords + run Technical & Behavioral mocks',
          outcome: 'Ready for targeted internship and entry-level pipelines',
        },
        {
          stage: 'Phase 4',
          timeframe: 'Launch Window',
          focus: 'Track high-fit roles, hackathons, and referrals',
          outcome: 'Sustained weekly application momentum',
        },
      ],
      opportunities: [
        `${career} Internships & Co-op Programs`,
        `Entry-Level ${career} Roles & Campus Hackathons`,
      ],
      challenges: [
        missing.length > 0
          ? `Requires deliberate practice in ${missing.join(', ')} to clear technical screens`
          : 'Maintaining consistent weekly execution alongside coursework',
        'Translating coursework into concise, metric-backed portfolio artifacts',
      ],
      outlookNote: `Exploratory estimate based on ${hours} hrs/week and ${reqs.length - missing.length}/${reqs.length} matching Twin skills.`,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    scenarioSummary: `Comparing ${careers.join(' vs. ')} at ${hours} hrs/week under focus: "${input.whatIfFocus || 'Balanced study & builds'}".`,
    weeklyHoursAssumed: hours,
    paths,
    disclaimer:
      'Exploratory simulation estimates preparation timeline from your Digital Twin baseline and weekly commitment—outcomes are guidance estimates, never hiring guarantees.',
  };
}

// 3. Skill Gap Fallback
export function fallbackSkillGapReport(twin: StudentTwin, targetRole: string): SkillGapReport {
  const role = targetRole.trim() || twin.careerGoal;
  const reqs = getRoleCoreSkills(role);
  const skillMap = getStudentSkillLookup(twin);

  const strongSkills: string[] = [];
  const weakSkills: SkillGapReport['weakSkills'] = [];
  const missingSkills: SkillGapReport['missingSkills'] = [];

  for (const req of reqs) {
    const level = scoreSkillOverlap(skillMap, req);
    if (level >= 72) {
      strongSkills.push(req);
    } else if (level > 0) {
      weakSkills.push({
        skill: req,
        currentLevel: level,
        targetLevel: 78,
        priority: level < 55 ? 'High' : 'Moderate',
        reason: `Currently at ${level}%—${role} postings expect >= 75% verified confidence.`,
        recommendedAction: `Complete an Intermediate challenge on ${req} in Adaptive Challenges.`,
      });
    } else {
      missingSkills.push({
        skill: req,
        currentLevel: 0,
        targetLevel: 72,
        priority: missingSkills.length === 0 ? 'Critical' : 'High',
        reason: `Core requirement for entry-level ${role} roles not yet verified in your Skill Passport.`,
        recommendedAction: `Add a ${req} milestone in your Learning Roadmap & Project Lab.`,
      });
    }
  }

  const coveragePercent = Math.max(
    25,
    Math.min(
      96,
      Math.round(
        (reqs.reduce((sum, r) => sum + Math.min(80, scoreSkillOverlap(skillMap, r)), 0) /
          Math.max(1, reqs.length * 80)) *
          100
      )
    )
  );

  return {
    targetRole: role,
    generatedAt: new Date().toISOString(),
    coveragePercent,
    strongSkills: strongSkills.length > 0 ? strongSkills : twin.skills.slice(0, 3).map((s) => s.name),
    weakSkills,
    missingSkills,
    summary: `Digital Twin coverage for ${role} stands at ${coveragePercent}% (${strongSkills.length} strong, ${weakSkills.length} developing, ${missingSkills.length} missing). Prioritizing ${missingSkills[0]?.skill || weakSkills[0]?.skill || role} yields the fastest readiness boost.`,
  };
}

// 4. Learning Roadmap Fallback
export function fallbackLearningRoadmap(
  twin: StudentTwin,
  input: { targetRole: string; horizonDays: number; weeklyHours: number }
): LearningRoadmap {
  const role = input.targetRole.trim() || twin.careerGoal;
  const reqs = getRoleCoreSkills(role);
  const hours = Math.max(4, input.weeklyHours || 12);
  const gapMissing = twin.skillGapReport?.missingSkills.map((m) => m.skill) ?? [];
  const p1Skill = gapMissing[0] || reqs[0] || 'Python';
  const p2Skill = gapMissing[1] || reqs[3] || 'Docker';
  const p3Skill = reqs[2] || 'REST APIs';

  const blockHours = Math.max(1.5, Math.round((hours / 5) * 10) / 10);

  return {
    targetRole: role,
    horizonDays: input.horizonDays,
    weeklyHours: hours,
    generatedAt: new Date().toISOString(),
    overview: `Focused ${input.horizonDays}-day ${role} acceleration plan calibrated to ${hours} hrs/week—prioritizing ${p1Skill}, ${p2Skill}, and evaluated Project Lab delivery.`,
    milestones: [
      {
        id: 'ms-1',
        phase: `Days 1–${Math.round(input.horizonDays / 3)} · Foundations`,
        title: `${p1Skill} & Core Mechanics`,
        targetSkills: [p1Skill, reqs[0]],
        tasks: [
          { id: 'task-1-1', title: `Master core patterns & debugging in ${p1Skill}`, durationHours: 4, resourceHint: 'Official docs + 10 targeted exercises', completed: false },
          { id: 'task-1-2', title: `Solve 2 timed ${p1Skill} challenges in Skill Intelligence`, durationHours: 3, resourceHint: 'Skillora Adaptive Challenges', completed: false },
          { id: 'task-1-3', title: `Write clean unit tests for ${reqs[0]} utilities`, durationHours: 3, resourceHint: 'Pytest / Vitest starter suite', completed: false },
        ],
      },
      {
        id: 'ms-2',
        phase: `Days ${Math.round(input.horizonDays / 3) + 1}–${Math.round((input.horizonDays * 2) / 3)} · Applied Systems`,
        title: `${p2Skill} & End-to-End Integration`,
        targetSkills: [p2Skill, p3Skill],
        tasks: [
          { id: 'task-2-1', title: `Build working ${p2Skill} service prototype in Project Lab`, durationHours: 5, resourceHint: 'Skillora Project Lab Coach', completed: false },
          { id: 'task-2-2', title: `Instrument error handling, logging & latency checks`, durationHours: 4, resourceHint: 'Structured JSON validation & logs', completed: false },
          { id: 'task-2-3', title: `Document architecture & setup in GitHub README`, durationHours: 2, resourceHint: 'Project Lab README Generator', completed: false },
        ],
      },
      {
        id: 'ms-3',
        phase: `Days ${Math.round((input.horizonDays * 2) / 3) + 1}–${input.horizonDays} · Readiness & Applications`,
        title: `${role} Interviews & Portfolio Polish`,
        targetSkills: [role, p3Skill],
        tasks: [
          { id: 'task-3-1', title: `Run Technical & Behavioral mock interview rounds`, durationHours: 3, resourceHint: 'Mock Interview Studio', completed: false },
          { id: 'task-3-2', title: `Tailor ATS resume & cover letter for top 3 roles`, durationHours: 2, resourceHint: 'Resume & Cover Letter Engine', completed: false },
          { id: 'task-3-3', title: `Apply to matched internships, hackathons, or entry jobs`, durationHours: 2, resourceHint: 'AI Opportunity Hub', completed: false },
        ],
      },
    ],
    weeklySchedule: [
      { day: 'Mon', focus: `${p1Skill} Core Concepts & Reading`, hours: blockHours, activityType: 'Theory' },
      { day: 'Tue', focus: `${reqs[0]} Coding & Challenge Drills`, hours: blockHours, activityType: 'Coding Practice' },
      { day: 'Thu', focus: `${p2Skill} Project Lab Implementation`, hours: Math.round((blockHours + 0.5) * 10) / 10, activityType: 'Project Lab' },
      { day: 'Sat', focus: `End-to-End Feature Build & Testing`, hours: Math.round((blockHours + 0.5) * 10) / 10, activityType: 'Project Lab' },
      { day: 'Sun', focus: `Weekly Review & Mock Interview Practice`, hours: Math.max(1, Math.round((hours - blockHours * 4 - 1) * 10) / 10), activityType: 'Review' },
    ],
    learningVideos: [
      {
        id: `vid-${Date.now()}-1`,
        title: `${p1Skill} Deep Dive & Practical Architecture`,
        channelOrPlatform: 'freeCodeCamp / YouTube',
        topic: p1Skill,
        phaseTitle: `Days 1–${Math.round(input.horizonDays / 3)} · Foundations`,
        durationLabel: '38 min',
        searchQuery: `${p1Skill} tutorial for ${role}`,
        watched: false,
      },
      {
        id: `vid-${Date.now()}-2`,
        title: `Production ${p2Skill} Workflow in 30 Minutes`,
        channelOrPlatform: 'TechWorld with Nana',
        topic: p2Skill,
        phaseTitle: `Days ${Math.round(input.horizonDays / 3) + 1}–${Math.round((input.horizonDays * 2) / 3)} · Applied Systems`,
        durationLabel: '30 min',
        searchQuery: `${p2Skill} practical tutorial`,
        watched: false,
      },
      {
        id: `vid-${Date.now()}-3`,
        title: `Automated Testing & Clean ${p3Skill} Design`,
        channelOrPlatform: 'Fireship / ArjanCodes',
        topic: p3Skill,
        phaseTitle: `Days ${Math.round(input.horizonDays / 3) + 1}–${Math.round((input.horizonDays * 2) / 3)} · Applied Systems`,
        durationLabel: '24 min',
        searchQuery: `${p3Skill} best practices testing`,
        watched: false,
      },
      {
        id: `vid-${Date.now()}-4`,
        title: `Acing ${role} Technical Interviews`,
        channelOrPlatform: 'NeetCode / CS50',
        topic: 'Interview Prep',
        phaseTitle: `Days ${Math.round((input.horizonDays * 2) / 3) + 1}–${input.horizonDays} · Readiness & Applications`,
        durationLabel: '29 min',
        searchQuery: `${role} interview preparation guide`,
        watched: false,
      },
    ],
    practiceSession: {
      id: `prac-${Date.now()}`,
      phaseTitle: `Days 1–${Math.round(input.horizonDays / 3)} · Foundations`,
      skillFocus: p1Skill,
      prompt: `Describe how you would structure error handling, validation, and a basic automated test when building a ${p1Skill} module for a ${role} service. Include a short code or config snippet.`,
      starterHint: `Focus on input validation at boundaries, explicit failure states, and repeatable assertions.`,
      keyConcepts: ['input validation', 'error handling', 'automated test'],
      completed: false,
    },
    recommendedNextTopics: [p1Skill, p2Skill, 'Automated Evaluation & Testing'],
  };
}

// 4B. Practice Generator Fallback
export function fallbackPracticeSession(
  input: { phaseTitle: string; skillFocus: string }
): RoadmapPracticeSession {
  const skill = input.skillFocus || 'Python';
  return {
    id: `prac-${Date.now()}`,
    phaseTitle: input.phaseTitle,
    skillFocus: skill,
    prompt: `Write a concise implementation plan or short snippet demonstrating how to solve a real bottleneck in ${skill} (include edge cases, complexity/latency trade-off, and how you would test it).`,
    starterHint: `Anchor your answer around one concrete input/output example and one failure mode.`,
    keyConcepts: [skill.toLowerCase(), 'edge case', 'test'],
    completed: false,
  };
}

// 4C. Practice Evaluator Fallback
export function fallbackPracticeEvaluation(
  practice: RoadmapPracticeSession,
  submittedAnswer: string
): { score: number; passed: boolean; feedback: string } {
  const clean = submittedAnswer.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const low = clean.toLowerCase();
  const conceptHits = practice.keyConcepts.filter((c) => low.includes(c.toLowerCase())).length;
  const hasStructure = clean.includes('\n') || clean.includes('()') || clean.includes(':') || words >= 25;

  let score = 25;
  if (words < 8) score = 28;
  else {
    score = Math.min(
      94,
      Math.round(48 + Math.min(24, words * 0.45) + conceptHits * 8 + (hasStructure ? 8 : 0))
    );
  }
  const passed = score >= 65;

  return {
    score,
    passed,
    feedback: passed
      ? `Solid ${practice.skillFocus} practice response (${conceptHits}/${Math.max(1, practice.keyConcepts.length)} target concepts covered). You clearly framed the core mechanism; adding an explicit failure-case test will make it production-ready.`
      : `Your response needs more technical depth on ${practice.skillFocus}. Explicitly address: ${practice.keyConcepts.join(', ')}, and walk through one concrete input/output or code block.`,
  };
}

// 4F. Adaptive Roadmap Fallback
export function fallbackAdaptiveSchedule(
  roadmap: LearningRoadmap,
  missedSummary?: string
): {
  weeklySchedule: LearningRoadmap['weeklySchedule'];
  adaptiveNote: string;
  recommendedNextTopics: string[];
} {
  const pending = roadmap.milestones.flatMap((m) => m.tasks.filter((t) => !t.completed));
  const top1 = pending[0]?.title || `${roadmap.targetRole} capstone polish`;
  const top2 = pending[1]?.title || 'Challenge verification drill';
  const hrs = Math.max(4, roadmap.weeklyHours);
  const perDay = Math.round((hrs / 4) * 10) / 10;

  return {
    weeklySchedule: [
      { day: 'Mon', focus: `Recovery Block: ${top1.slice(0, 46)}`, hours: perDay, activityType: 'Coding Practice' },
      { day: 'Wed', focus: `Applied Lab: ${top2.slice(0, 46)}`, hours: perDay, activityType: 'Project Lab' },
      { day: 'Sat', focus: 'Deep Work Milestone Sprint', hours: Math.round((perDay + 0.5) * 10) / 10, activityType: 'Project Lab' },
      { day: 'Sun', focus: 'Concept Review & Check-In', hours: Math.max(1, Math.round((hrs - perDay * 3 - 0.5) * 10) / 10), activityType: 'Review' },
    ],
    adaptiveNote: `Rebalanced into 4 focused recovery sessions totaling ~${hrs} hrs/week prioritizing "${top1}" (${missedSummary?.trim() ? `noted constraint: "${missedSummary.trim()}"` : 'avoiding weekend overload'}).`,
    recommendedNextTopics: [
      pending[0]?.title || 'Project Containerization',
      pending[1]?.title || 'Automated Test Suite',
      'Mock Interview Walkthrough',
    ],
  };
}

// 5. Challenge Generator Fallback
export function fallbackGenerateChallenge(
  twin: StudentTwin,
  input: { category: ChallengeItem['category']; targetSkill: string; difficulty: ChallengeItem['difficulty'] }
): ChallengeItem {
  const skill = input.targetSkill.trim() || 'Python';
  const cat = input.category;

  const promptByCat: Record<ChallengeItem['category'], { title: string; prompt: string; hint: string; criteria: string[] }> = {
    Coding: {
      title: `${input.difficulty} ${skill}: Resilient Batch Processor`,
      prompt: `Write a clean ${skill} function or module design that processes a list of items in bounded batches (e.g., max 5 concurrent items), handles invalid entries without crashing the whole batch, and returns { succeeded, failed }. Explain time complexity and add 2 test cases.`,
      hint: `Validate input records at entry, isolate per-item exceptions, and cap batch/worker size.`,
      criteria: [
        'Handles empty or malformed input safely',
        'Separates succeeded vs failed results without aborting valid items',
        'Includes clear test scenarios and complexity note',
      ],
    },
    Technical: {
      title: `${input.difficulty} ${skill}: Production Architecture & Failure Audit`,
      prompt: `Design a production-ready workflow for ${skill} in a ${twin.careerGoal} application. Specify: (1) core components and interfaces, (2) 2 realistic failure modes (timeouts, stale data, or schema mismatch), and (3) how you monitor and verify correctness before release.`,
      hint: `Compare latency vs accuracy trade-offs and propose an automated CI validation gate.`,
      criteria: [
        `Demonstrates accurate ${skill} architectural concepts`,
        'Identifies concrete failure modes and mitigations',
        'Defines measurable verification or observability signals',
      ],
    },
    Aptitude: {
      title: `${input.difficulty} Quantitative & Algorithmic Reasoning (${skill})`,
      prompt: `A service handles 1,200 requests/min at 85ms average latency (p95 = 240ms). A new ${skill} step adds 65ms per uncached request with a 60% cache hit rate. Compute the new expected average latency, identify the bottleneck under a 3x traffic spike, and propose 2 optimizations.`,
      hint: `Expected added latency = (1 - cache_hit_rate) * 65ms. Consider concurrency and cache stampedes under 3x load.`,
      criteria: [
        'Accurate quantitative expected-latency calculation',
        'Correct diagnosis of tail-latency / concurrency bottleneck under 3x load',
        'Practical caching or batching optimization proposals',
      ],
    },
    'Problem-Solving': {
      title: `${input.difficulty} Debugging Scenario: ${skill} Regression`,
      prompt: `After a recent update involving ${skill}, user-facing accuracy dropped by 18% and p95 latency doubled in production while unit tests still passed. Outline your step-by-step triage plan to isolate root cause, protect users immediately, and prevent recurrence.`,
      hint: `Differentiate environment/data drift from code logic regressions and check rollback + golden evals.`,
      criteria: [
        'Logical isolation sequence (reproduce, diff metrics/data, narrow scope)',
        'Immediate mitigation (rollback/feature flag/circuit breaker)',
        'Long-term regression test or monitoring safeguard',
      ],
    },
  };

  const picked = promptByCat[cat];
  return {
    id: `chg-${Date.now()}`,
    title: picked.title,
    category: cat,
    difficulty: input.difficulty,
    targetSkill: skill,
    prompt: picked.prompt,
    starterHint: picked.hint,
    evaluationCriteria: picked.criteria,
    createdAt: new Date().toISOString(),
  };
}

// 6A. Challenge Evaluation Fallback
export function fallbackEvaluateChallenge(
  challenge: ChallengeItem,
  submittedAnswer: string
): ChallengeEvaluation {
  const clean = submittedAnswer.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const low = clean.toLowerCase();

  // Check technical signal quality honestly
  const technicalMarkers = [
    challenge.targetSkill.toLowerCase(),
    'test', 'error', 'exception', 'try', 'catch', 'latency', 'cache', 'index',
    'timeout', 'return', 'async', 'schema', 'validate', 'docker', 'sql', 'function',
    'complexity', 'o(', 'rollback', 'metric', 'queue', 'batch', 'api',
  ];
  const markerHits = technicalMarkers.filter((m) => low.includes(m)).length;
  const hasCodeOrBullets = clean.includes('\n') || clean.includes('=>') || clean.includes('def ') || clean.includes('function ');

  let score: number;
  if (words < 8) {
    score = 26;
  } else if (words < 20) {
    score = Math.min(62, 36 + markerHits * 6);
  } else {
    score = Math.min(93, Math.round(52 + Math.min(20, words * 0.28) + markerHits * 5 + (hasCodeOrBullets ? 7 : 0)));
  }

  const passed = score >= 65;
  const skillDelta = passed ? Math.max(4, Math.min(14, Math.round((score - 55) / 3))) : 1;

  return {
    challengeId: challenge.id,
    challengeTitle: challenge.title,
    targetSkill: challenge.targetSkill,
    category: challenge.category,
    difficulty: challenge.difficulty,
    submittedAnswer,
    score,
    passed,
    feedbackSummary: passed
      ? `Strong ${challenge.difficulty} ${challenge.targetSkill} submission (${score}/100). Your answer addresses core mechanics clearly (${markerHits} key technical signals detected) and meets verification criteria.`
      : `Needs stronger technical detail (${score}/100). Expand beyond brief notes with concrete ${challenge.targetSkill} implementation logic, edge-case handling, and verification tests.`,
    mistakeExplanations: passed
      ? [
          markerHits < 4
            ? `Consider detailing explicit failure modes and edge cases for ${challenge.targetSkill}.`
            : 'Verify automated boundary tests cover malformed or high-load inputs.',
        ]
      : [
          `Submission is too brief (${words} words) to verify all 3 criteria: ${challenge.evaluationCriteria.join('; ')}.`,
          'Missing explicit error handling or concrete input-to-output verification steps.',
        ],
    improvementSteps: [
      `Include at least 2 concrete edge-case test inputs for ${challenge.targetSkill}`,
      'State time/latency trade-offs explicitly alongside your main approach',
    ],
    skillDelta,
    evaluatedAt: new Date().toISOString(),
  };
}

// 4/6 Project Blueprint Fallback
export function fallbackProjectIdea(
  twin: StudentTwin,
  input: { level: LabProject['level']; focusArea: string }
): LabProject {
  const focus = input.focusArea.trim() || `${twin.careerGoal} Capstone`;
  const techs = getRoleCoreSkills(twin.careerGoal).slice(0, 4);

  return {
    id: `proj-${Date.now()}`,
    title: `${focus} (${input.level} Build)`,
    level: input.level,
    targetRole: twin.careerGoal,
    description: `End-to-end ${input.level.toLowerCase()} engineering project focused on "${focus}", combining typed API design, measurable quality evaluation, and clean repository documentation for ${twin.careerGoal} interviews.`,
    objectives: [
      `Design modular architecture for ${focus} using ${techs.slice(0, 2).join(' & ')}`,
      'Implement input validation, error handling, and measurable test benchmarks',
      'Publish reproducible setup steps and architecture notes for recruiters',
    ],
    technologies: techs,
    milestones: [
      { id: 'pm-1', title: 'Core Data Schema & Project Setup', guidance: 'Initialize repository, environment config, and typed interfaces.', completed: false },
      { id: 'pm-2', title: `Implement Primary ${focus} Pipeline`, guidance: `Build core logic using ${techs.slice(0, 2).join(' and ')} with clear boundaries.`, completed: false },
      { id: 'pm-3', title: 'Evaluation Harness & Edge-Case Tests', guidance: 'Write automated tests measuring accuracy, error paths, and latency.', completed: false },
      { id: 'pm-4', title: 'README Polish & AI Evaluation Submission', guidance: 'Generate GitHub README, record key metrics, and submit below.', completed: false },
    ],
    status: 'In Progress',
    guideHistory: [],
    addedToPortfolio: false,
    createdAt: new Date().toISOString(),
  };
}

// 4D. Project Suggestions Fallback
export function fallbackProjectSuggestions(
  twin: StudentTwin,
  interestFocus?: string
): ProjectSuggestionItem[] {
  const rawInterests = (
    interestFocus?.trim() ||
    twin.interests.join(', ') ||
    twin.careerGoal
  )
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const primary = rawInterests[0] || twin.careerGoal;
  const secondary = rawInterests[1] || 'Developer Productivity';
  const techs = getRoleCoreSkills(twin.careerGoal);

  return [
    {
      id: `psug-${Date.now()}-1`,
      title: `Evaluated ${primary} Copilot with Grounded Metrics`,
      level: twin.experienceLevel,
      focusArea: twin.careerGoal,
      summary: `Build a domain-focused assistant around ${primary} featuring automated citation checks, latency tracking, and regression test fixtures.`,
      matchedInterests: [primary, secondary],
      technologies: techs.slice(0, 4),
      estimatedDuration: '1–2 weeks',
    },
    {
      id: `psug-${Date.now()}-2`,
      title: `Containerized ${secondary} Benchmarking API`,
      level: twin.experienceLevel === 'Beginner' ? 'Intermediate' : twin.experienceLevel,
      focusArea: 'Backend & Deployment',
      summary: `Create a Dockerized REST service that ingests real datasets, computes quality metrics in SQL, and exposes an accessible web dashboard.`,
      matchedInterests: [secondary, primary],
      technologies: ['Python', 'Docker', 'SQL', 'REST APIs'],
      estimatedDuration: '2 weeks',
    },
    {
      id: `psug-${Date.now()}-3`,
      title: `Open-Source Accessibility & Quality Auditor CLI`,
      level: 'Beginner',
      focusArea: 'Developer Tools',
      summary: `Ship a lightweight CLI and GitHub Action that checks repositories for missing README sections, type checks, and WCAG accessibility basics.`,
      matchedInterests: [primary, 'Open Source'],
      technologies: ['TypeScript', 'Node.js', 'Git', 'Testing'],
      estimatedDuration: '1 week',
    },
  ];
}

// 4E. Project Guide Fallback
export function fallbackProjectGuide(
  project: LabProject,
  question: string
): ProjectGuideEntry {
  const nextMs = project.milestones.find((m) => !m.completed);
  const stack = project.technologies.slice(0, 3).join(', ') || 'your core stack';

  return {
    id: `pguide-${Date.now()}`,
    question,
    guidance: `For "${project.title}" (${stack}), focus on keeping data validation, business logic, and external API calls cleanly separated. Your immediate next milestone is "${nextMs?.title ?? 'Final polish & evaluation'}". Regarding "${question.slice(0, 80)}", verify inputs at boundaries first and add one reproducible smoke test before moving forward.`,
    stepsOrCode: [
      `1. Isolate the module responsibility for "${nextMs?.title ?? project.title}" in its own typed file`,
      `2. Add explicit error handling + structured return objects so failures are easy to trace`,
      `3. Write 2–3 automated assertions covering normal input and edge/empty input`,
      `4. Capture 1 concrete metric (latency, pass rate, or recall@k) in your README before submitting`,
    ],
    createdAt: new Date().toISOString(),
  };
}

// 6B. Project Evaluation Fallback
export function fallbackProjectEvaluation(
  project: LabProject,
  submissionNotes: string,
  submissionCodeOrRepo: string
): NonNullable<LabProject['aiFeedback']> {
  const combined = `${submissionNotes} ${submissionCodeOrRepo}`.trim();
  const words = combined.split(/\s+/).filter(Boolean).length;
  const completedRatio =
    project.milestones.filter((m) => m.completed).length / Math.max(1, project.milestones.length);
  const repoIncluded = submissionCodeOrRepo.trim().length > 15;

  const score =
    words < 10
      ? 48
      : Math.min(94, Math.round(62 + completedRatio * 18 + Math.min(10, words * 0.15) + (repoIncluded ? 6 : 0)));

  return {
    score,
    strengths: [
      `Clear project scope aligned with ${project.targetRole} (${Math.round(completedRatio * 100)}% milestones completed)`,
      repoIncluded
        ? 'Provided concrete code/repository reference for reproducible review'
        : 'Structured implementation summary covering key project modules',
    ],
    improvements: [
      'Include quantified benchmark results (e.g., p95 latency, test pass rate, or accuracy) in your README',
      repoIncluded ? 'Add containerized Docker setup or CI test badge for instant verification' : 'Attach a public GitHub URL or key code module snippet',
    ],
    skillsDemonstrated: project.technologies.slice(0, 4),
    evaluatedAt: new Date().toISOString(),
  };
}

// 7. Portfolio Fallback
export function fallbackPortfolioProfile(twin: StudentTwin): PortfolioProfile {
  const portfolioProjects = twin.projects.filter((p) => p.addedToPortfolio || p.status === 'Evaluated');
  const topSkills = twin.skills
    .slice()
    .sort((a, b) => b.level - a.level)
    .slice(0, 5)
    .map((s) => s.name);

  const highlights: string[] = [];
  for (const p of portfolioProjects.slice(0, 2)) {
    highlights.push(
      `${p.aiFeedback ? `${p.aiFeedback.score}/100 Evaluated Build` : p.status}: ${p.title} (${p.technologies.slice(0, 3).join(', ')})`
    );
  }
  if (twin.challengeHistory.length > 0) {
    highlights.push(`Completed ${twin.challengeHistory.length} verified Skill Intelligence challenges`);
  }
  if (twin.officialCertifications.length > 0) {
    highlights.push(`Certified in ${twin.officialCertifications.map((c) => c.title).join(' & ')}`);
  }
  if (highlights.length === 0) {
    highlights.push(`Actively developing verified skills in ${topSkills.join(', ') || twin.careerGoal}`);
  }

  return {
    headline: `${twin.careerGoal} Candidate · ${topSkills.slice(0, 3).join(' · ') || twin.degree}`,
    bio: `${twin.year} ${twin.degree || twin.education} builder focused on ${twin.careerGoal}. Verified across Skillora in ${topSkills.join(', ') || 'software engineering fundamentals'}${portfolioProjects[0] ? `, highlighted by "${portfolioProjects[0].title}"` : ''}.`,
    featuredProjectIds: portfolioProjects.map((p) => p.id),
    highlights,
    lastGeneratedAt: new Date().toISOString(),
  };
}

// 7B. Resume Analyze Fallback
const KNOWN_RESUME_SKILLS = [
  'Python', 'TypeScript', 'JavaScript', 'React', 'Node.js', 'FastAPI', 'SQL', 'PostgreSQL',
  'Docker', 'Kubernetes', 'AWS', 'GCP', 'Git', 'PyTorch', 'TensorFlow', 'Machine Learning',
  'LLM Prompting', 'REST APIs', 'GraphQL', 'CI/CD', 'Linux', 'Figma', 'Java', 'C++',
  'Vector Databases', 'Unit Testing', 'HTML', 'CSS', 'Tailwind',
];

export function fallbackResumeAnalyze(
  twin: StudentTwin,
  rawText: string,
  fileName?: string
): ResumeProfile {
  const low = rawText.toLowerCase();
  const extractedSkills = KNOWN_RESUME_SKILLS.filter((s) => low.includes(s.toLowerCase()));
  const roleReqs = getRoleCoreSkills(twin.careerGoal);
  const missingKeywords = roleReqs.filter(
    (req) => !extractedSkills.some((e) => e.toLowerCase() === req.toLowerCase())
  );

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 18)
    .slice(0, 5);

  const hasMetrics = /\d+%|\d+ms|\d+\s*(users|queries|tests|hrs)/i.test(rawText);
  const atsScore = Math.max(
    42,
    Math.min(92, 52 + extractedSkills.length * 4 + (hasMetrics ? 12 : 0) - missingKeywords.length * 3)
  );

  return {
    fileName,
    rawText,
    extractedSkills: extractedSkills.length > 0 ? extractedSkills : twin.skills.slice(0, 4).map((s) => s.name),
    extractedExperience:
      lines.length > 0 ? lines : [`Academic background: ${twin.degree || twin.education} (${twin.year})`],
    atsScore,
    missingKeywords: missingKeywords.length > 0 ? missingKeywords : ['CI/CD', 'Automated Testing'],
    strengths: [
      `Detected ${extractedSkills.length} relevant technical skills matching ${twin.careerGoal}`,
      hasMetrics ? 'Includes quantifiable engineering metrics' : 'Clean scannable structure for ATS parsing',
    ],
    suggestions: [
      missingKeywords.length > 0
        ? `Add verified evidence for ${missingKeywords.join(', ')} if practiced in Project Lab.`
        : 'Continue highlighting evaluation metrics and architecture trade-offs.',
      hasMetrics ? 'Lead each project bullet with strong action verbs + impact.' : 'Quantify project outcomes (e.g., accuracy %, response time, or test count).',
      'Align summary headline directly with the target internship or entry-level job title.',
    ],
    jobMatch: twin.resumeProfile?.jobMatch ?? null,
    generatedDraft: twin.resumeProfile?.generatedDraft ?? null,
    updatedAt: new Date().toISOString(),
  };
}

// 7C. Resume Job Match Fallback
export function fallbackResumeJobMatch(
  twin: StudentTwin,
  resumeText: string,
  input: { targetRole: string; companyName?: string; jobDescription: string }
): ResumeJobMatchResult {
  const evidence = `${resumeText} ${twin.skills.map((s) => s.name).join(' ')} ${twin.projects.map((p) => p.technologies.join(' ')).join(' ')}`.toLowerCase();
  const jdLow = input.jobDescription.toLowerCase();

  const jdKeywords = KNOWN_RESUME_SKILLS.filter((k) => jdLow.includes(k.toLowerCase()));
  const targetPool = jdKeywords.length > 0 ? jdKeywords : getRoleCoreSkills(input.targetRole);

  const matchedKeywords = targetPool.filter((k) => evidence.includes(k.toLowerCase()));
  const missingKeywords = targetPool.filter((k) => !evidence.includes(k.toLowerCase()));

  const matchScore = Math.max(
    45,
    Math.min(95, Math.round((matchedKeywords.length / Math.max(1, targetPool.length)) * 88 + 10))
  );

  return {
    targetRole: input.targetRole,
    companyName: input.companyName,
    matchScore,
    matchedKeywords,
    missingKeywords,
    tailoringSuggestions: [
      `Prioritize ${matchedKeywords.slice(0, 3).join(', ') || input.targetRole} in the top third of your resume.`,
      missingKeywords.length > 0
        ? `Address missing terms (${missingKeywords.join(', ')}) by completing a quick Project Lab milestone before applying.`
        : 'All detected role keywords are represented—sharpen impact metrics in your top 2 bullets.',
      `Reference specific outcomes tailored to ${input.companyName || input.targetRole}.`,
    ],
    analyzedAt: new Date().toISOString(),
  };
}

// 7D. Honest Resume Draft Fallback
export function fallbackResumeBuild(twin: StudentTwin, targetRole: string): GeneratedResumeDraft {
  const skillsList = twin.skills.map((s) => s.name);
  const projectBullets = twin.projects.map((p) => ({
    title: p.title,
    bullets: [
      p.description,
      `Technologies: ${p.technologies.join(', ')}${p.aiFeedback ? ` · Verified Evaluation Score: ${p.aiFeedback.score}/100` : ''}.`,
    ],
  }));

  const certsLine =
    twin.officialCertifications.length > 0
      ? twin.officialCertifications.map((c) => `${c.title} (${c.issuer})`).join(' · ')
      : 'Verified Skillora Skill Passport';

  const educationLine = `${twin.degree || twin.education} · ${twin.year}`;
  const headline = `${twin.name} | ${targetRole} Builder (${skillsList.slice(0, 4).join(', ')})`;
  const summary = `${twin.year} ${twin.degree || twin.education} student focused on ${targetRole}. Verified proficiency in ${skillsList.slice(0, 5).join(', ') || 'core software engineering'} with hands-on Project Lab deliverables.`;

  const mdProjects = projectBullets
    .map((pb) => `### ${pb.title}\n${pb.bullets.map((b) => `- ${b}`).join('\n')}`)
    .join('\n\n');

  const fullMarkdown = `# ${twin.name}
**${headline}**
${twin.email} · ${twin.preferredLocation}

## Summary
${summary}

## Skills
${skillsList.join(', ')}

## Projects
${mdProjects || '- Actively building first evaluated capstone project in Skillora Project Lab.'}

## Education & Certifications
- ${educationLine}
- ${certsLine}
`;

  return {
    headline,
    summary,
    skillsSection: skillsList,
    educationLine,
    projectBullets,
    certificationsLine: certsLine,
    fullMarkdown,
    generatedAt: new Date().toISOString(),
  };
}

// 7E. Cover Letter Fallback
export function fallbackCoverLetter(
  twin: StudentTwin,
  input: { company: string; targetRole: string; jobDescription: string; tone: CoverLetterRecord['tone'] }
): string {
  const topSkills = twin.skills
    .slice()
    .sort((a, b) => b.level - a.level)
    .slice(0, 4)
    .map((s) => s.name)
    .join(', ');
  const topProject = twin.projects[0];
  const opener =
    input.tone === 'Enthusiastic'
      ? `I am thrilled to apply for the ${input.targetRole} position at ${input.company}.`
      : input.tone === 'Concise'
        ? `Please accept my application for the ${input.targetRole} role at ${input.company}.`
        : `I am writing to express my strong interest in the ${input.targetRole} opportunity at ${input.company}.`;

  const projectSentence = topProject
    ? `Recently, I engineered "${topProject.title}" using ${topProject.technologies.slice(0, 4).join(', ')}${topProject.aiFeedback ? `, earning a ${topProject.aiFeedback.score}/100 technical evaluation` : ''}.`
    : `Through hands-on engineering challenges and structured technical labs, I have built strong practical execution.`;

  return `Dear ${input.company} Hiring Team,

${opener} As a ${twin.year} ${twin.degree || twin.education} student specializing in ${twin.careerGoal}, I bring verified capabilities in ${topSkills || 'software development and problem-solving'}.

${projectSentence} ${input.jobDescription.trim() ? `Reading your role focus around ${input.jobDescription.trim().slice(0, 120)} resonates directly with how I approach testable, reliable software.` : ''}

Thank you for your time and consideration. I would welcome the opportunity to contribute to ${input.company} and discuss how my verified skills fit your team.

Sincerely,
${twin.name}`;
}

// 8B. Parse Custom Opportunity Fallback
export function fallbackParseCustomOpportunity(
  input: { rawDescription: string; sourceUrl?: string }
): OpportunityItem {
  const lines = input.rawDescription.split('\n').map((l) => l.trim()).filter(Boolean);
  const low = input.rawDescription.toLowerCase();
  const title = lines[0]?.slice(0, 72) || 'Custom Tracked Role';
  const organization = lines[1]?.slice(0, 48) || 'Target Organization';
  const matchedSkills = KNOWN_RESUME_SKILLS.filter((k) => low.includes(k.toLowerCase()));

  return {
    id: `opp-custom-${Date.now()}`,
    title,
    organization,
    opportunityType: low.includes('hackathon')
      ? 'Hackathon'
      : low.includes('intern')
        ? 'Internship'
        : low.includes('fresher')
          ? 'Fresher Job'
          : 'Entry-Level Job',
    category: 'Custom Opportunity',
    location: low.includes('remote') ? 'Remote' : 'Hybrid / See posting',
    workMode: low.includes('remote') ? 'Remote' : low.includes('on-site') ? 'On-site' : 'Hybrid',
    experienceLevel: low.includes('senior') || low.includes('lead') ? 'Advanced' : low.includes('intern') ? 'Beginner' : 'Intermediate',
    requiredSkills: matchedSkills.length > 0 ? matchedSkills.slice(0, 5) : ['Python', 'Problem Solving'],
    preferredSkills: matchedSkills.slice(5, 8),
    compensationOrRange: 'Per posting',
    deadlineLabel: 'Per posting',
    summary: input.rawDescription.trim().slice(0, 260),
    eligibilityNote: 'Parsed from user-submitted posting; verify final requirements on the official link.',
    sourceUrl: input.sourceUrl?.trim() || undefined,
    sourceKind: 'user-added',
    isUserAdded: true,
  };
}

// 8C. Opportunity Match Fallback
export function fallbackOpportunityMatch(
  twin: StudentTwin,
  opportunity: OpportunityItem,
  options?: { includeCoverLetter?: boolean; resumeSnippet?: string }
): OpportunityMatchAnalysis {
  const skillMap = getStudentSkillLookup(twin);
  const extraLow = (options?.resumeSnippet ?? '').toLowerCase();

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of opportunity.requiredSkills) {
    if (scoreSkillOverlap(skillMap, req) >= 40 || extraLow.includes(req.toLowerCase())) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }

  const ratio = matchedSkills.length / Math.max(1, opportunity.requiredSkills.length);
  const matchScore = Math.max(42, Math.min(96, Math.round(35 + ratio * 58)));
  const eligible = ratio >= 0.55;

  const coverLetterDraft = options?.includeCoverLetter
    ? fallbackCoverLetter(twin, {
        company: opportunity.organization,
        targetRole: opportunity.title,
        jobDescription: opportunity.summary,
        tone: 'Professional',
      })
    : undefined;

  return {
    opportunityId: opportunity.id,
    matchScore,
    eligible,
    eligibilityVerdict: eligible
      ? `Strong eligibility — you match ${matchedSkills.length}/${Math.max(1, opportunity.requiredSkills.length)} core requirements.`
      : `Partial match (${matchedSkills.length}/${Math.max(1, opportunity.requiredSkills.length)} core skills) — close gaps in ${missingSkills.slice(0, 2).join(', ')} first.`,
    matchingReasons: [
      matchedSkills.length > 0
        ? `Verified alignment in ${matchedSkills.join(', ')}`
        : `Relevant ${twin.degree || 'academic'} foundation for ${opportunity.opportunityType}`,
      `${twin.projects.length} Project Lab build(s) strengthen practical proof for ${opportunity.organization}`,
    ],
    matchedSkills,
    missingSkills,
    resumeTips: [
      `Highlight ${matchedSkills.slice(0, 3).join(', ') || opportunity.requiredSkills[0]} in your top summary & project bullets.`,
      missingSkills.length > 0
        ? `Bridge ${missingSkills[0]} via an Adaptive Challenge or Project Lab milestone before submitting.`
        : 'Include concrete evaluation metrics (accuracy, latency, or user impact).',
    ],
    coverLetterDraft,
    analyzedAt: new Date().toISOString(),
  };
}

// 9A. Interview Question Fallback
export function fallbackInterviewQuestion(
  twin: StudentTwin,
  input: {
    targetRole: string;
    interviewType: InterviewRoundType;
    difficulty?: ExperienceLevel;
    focusTopic?: string;
    previousQuestions?: string[];
  }
): { question: string; contextTip: string } {
  const diff = input.difficulty || twin.experienceLevel;
  const topic = input.focusTopic?.trim() || twin.skills[0]?.name || input.targetRole;
  const asked = new Set((input.previousQuestions ?? []).map((q) => q.toLowerCase()));

  const pools: Record<InterviewRoundType, Array<{ question: string; contextTip: string }>> = {
    Technical: [
      {
        question: `In a ${diff.toLowerCase()} ${input.targetRole} system using ${topic}, how would you diagnose and fix a sudden spike in p95 latency or inaccurate outputs without breaking existing users?`,
        contextTip: 'Walk through observability metrics first, isolate root cause, propose a safe rollback/fix, and explain regression tests.',
      },
      {
        question: `Design an API endpoint and storage strategy for a ${input.targetRole} feature focused on ${topic}. What edge cases and validation checks would you enforce?`,
        contextTip: 'Cover input schemas, rate/error handling, database or retrieval indexing, and automated test coverage.',
      },
      {
        question: `Explain a non-trivial technical trade-off you made in one of your ${topic} projects—what alternative did you reject and why?`,
        contextTip: 'Highlight constraints (cost, latency, complexity), what broke or improved, and how you measured the result.',
      },
    ],
    Behavioral: [
      {
        question: `Tell me about a time a technical bug, deadline slip, or teammate disagreement threatened a project. How did you handle communication and get back on track?`,
        contextTip: 'Use STAR structure (Situation, Task, specific Action you took, measurable Result).',
      },
      {
        question: `Describe a moment when you had to learn an unfamiliar tool or ${topic} concept quickly to unblock your team. How did you approach it?`,
        contextTip: 'Emphasize structured learning, testing assumptions early, and sharing documentation with peers.',
      },
    ],
    HR: [
      {
        question: `What specifically draws you to ${input.targetRole} work right now, and how do your recent projects show readiness to contribute in your first 60 days?`,
        contextTip: 'Connect genuine curiosity, 1 concrete verified project, and eagerness to take feedback.',
      },
      {
        question: `How do you prioritize competing tasks when balancing coursework, skill practice, and internship preparation?`,
        contextTip: 'Give a crisp example of time-blocking, trade-offs, and consistent delivery.',
      },
    ],
  };

  const candidates = pools[input.interviewType];
  const unused = candidates.find((c) => !asked.has(c.question.toLowerCase())) ?? candidates[0];
  return unused;
}

// 9B. Interview Evaluate Fallback
export function fallbackInterviewEvaluate(
  twin: StudentTwin,
  input: {
    targetRole: string;
    interviewType: InterviewRoundType;
    difficulty?: ExperienceLevel;
    question: string;
    userAnswer: string;
    sessionId?: string;
    questionNumber?: number;
    voiceTranscriptUsed?: boolean;
  }
): InterviewEvaluation {
  const clean = input.userAnswer.trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const low = clean.toLowerCase();
  const structuredHits = ['first', 'second', 'because', 'trade', 'measure', 'test', 'result', 'metric', 'latency', 'error'].filter(
    (w) => low.includes(w)
  ).length;

  const base = words < 12 ? 38 : Math.min(91, Math.round(55 + Math.min(20, words * 0.35) + structuredHits * 4));
  const accuracyScore = Math.min(95, base + 1);
  const relevanceScore = Math.min(95, base);
  const communicationScore = Math.min(94, words > 25 ? base + 2 : base - 4);
  const problemSolvingScore = Math.min(94, structuredHits >= 2 ? base + 2 : base - 3);
  const overallScore = Math.round(
    (accuracyScore + relevanceScore + communicationScore + problemSolvingScore) / 4
  );

  return {
    id: `int-${Date.now()}`,
    sessionId: input.sessionId,
    questionNumber: input.questionNumber,
    question: input.question,
    interviewType: input.interviewType,
    difficulty: input.difficulty || twin.experienceLevel,
    targetRole: input.targetRole,
    userAnswer: input.userAnswer,
    accuracyScore,
    relevanceScore,
    communicationScore,
    problemSolvingScore,
    clarityScore: communicationScore,
    confidenceScore: relevanceScore,
    overallScore,
    voiceTranscriptUsed: input.voiceTranscriptUsed,
    strengths:
      words >= 20
        ? [
            `Addressed the ${input.interviewType.toLowerCase()} prompt directly with relevant ${input.targetRole} framing`,
            structuredHits >= 2 ? 'Demonstrated structured trade-off and verification thinking' : 'Clear baseline explanation',
          ]
        : ['Concise initial thought on the prompt'],
    improvements: [
      words < 30
        ? 'Expand your response with a concrete example, edge case, and measurable outcome'
        : 'Add one explicit metric (latency, test pass rate, or before/after delta) to anchor impact',
      input.interviewType === 'Behavioral'
        ? 'Make the final Result step explicit with what changed afterward'
        : 'Mention how you would test and monitor the change post-deployment',
    ],
    modelAnswerOutline: `1. Direct answer framing the core mechanism or STAR situation. 2. Concrete engineering/action steps (${input.targetRole} trade-offs). 3. Verification/metrics and clear measurable takeaway.`,
    prepPlan: [
      `Rehearse a 90-second STAR + metric story from your top Project Lab build`,
      `Run 1 follow-up ${input.interviewType} round focusing on edge-case reasoning`,
      'Review missing keywords in your Skill Gap report before applying',
    ],
    evaluatedAt: new Date().toISOString(),
  };
}

// Peer Team Formation Fallback
export function fallbackTeamFormation(
  twin: StudentTwin,
  peers: PeerProfile[],
  projectTheme: string
): TeamFormationProposal {
  const leadSkills = twin.skills.slice(0, 3).map((s) => s.name);
  const assignments: TeamFormationProposal['roleAssignments'] = [
    {
      memberName: `${twin.name} (You)`,
      role: `${twin.careerGoal} & Architecture Lead`,
      requiredSkills: leadSkills.length > 0 ? leadSkills : ['Python', 'REST APIs'],
      contribution: `Own core ${twin.careerGoal} logic, API integration, and test harness for "${projectTheme}".`,
    },
  ];

  for (const p of peers.slice(0, 2)) {
    assignments.push({
      memberName: p.name,
      role: p.careerGoal.includes('Frontend') || p.careerGoal.includes('Design') ? 'Frontend & UX Lead' : 'Cloud & Deployment Partner',
      requiredSkills: p.skills.slice(0, 3),
      contribution: `Drive ${p.skills.slice(0, 2).join(' & ') || p.careerGoal} deliverables aligned with "${projectTheme}".`,
    });
  }

  if (assignments.length < 3) {
    assignments.push({
      memberName: 'Recruitable Frontend / Product Partner',
      role: 'UI/UX & Demo Presentation Lead',
      requiredSkills: ['TypeScript', 'React', 'Accessibility'],
      contribution: 'Build responsive workspace UI and hackathon pitch walkthrough.',
    });
  }

  return {
    id: `team-${Date.now()}`,
    projectTheme,
    synergySummary: `Complementary squad combining ${twin.name}'s ${twin.careerGoal} strengths with ${peers.length > 0 ? peers.slice(0, 2).map((p) => p.name).join(' and ') : 'frontend & cloud roles'} to ship "${projectTheme}" cleanly.`,
    roleAssignments: assignments,
    createdAt: new Date().toISOString(),
  };
}

// 10A. Central Career Mentor Fallback
export function fallbackCentralMentor(
  twin: StudentTwin,
  message: string
): { reply: string; recommendedActions: string[]; nextBestAction?: NextBestAction } {
  const low = message.toLowerCase();
  const topGap = twin.skillGapReport?.missingSkills[0]?.skill || twin.skillGapReport?.weakSkills[0]?.skill || 'Docker';
  const topOpp = twin.opportunities[0];
  const resumeAts = twin.resumeProfile?.atsScore ?? 0;

  if (low.includes('resume') || low.includes('ats') || low.includes('cv')) {
    return {
      reply: `Your Resume Intelligence ATS score is currently ${resumeAts}/100 for ${twin.careerGoal}. Your strongest asset is verified project evidence (${twin.projects[0]?.title || 'Project Lab'}); adding quantified metrics and keywords like ${twin.resumeProfile?.missingKeywords.slice(0, 2).join(', ') || topGap} will lift callback odds.`,
      recommendedActions: [
        'Run Job-Specific Resume Match against your target posting',
        'Regenerate Honest Resume Draft after closing your next milestone',
      ],
      nextBestAction: {
        title: 'Tailor Resume & Cover Letter',
        rationale: `ATS score is ${resumeAts}/100; align missing keywords truthfully.`,
        targetPage: 'resume',
        ctaLabel: 'Open Resume Engine',
        priority: 'Recommended',
        updatedAt: new Date().toISOString(),
      },
    };
  }

  if (low.includes('internship') || low.includes('job') || low.includes('opportun') || low.includes('hackathon')) {
    return {
      reply: `At ${twin.readiness.overallScore}/100 overall readiness, you are well positioned for internships and hackathons aligned with ${twin.careerGoal}. ${topOpp ? `Top match right now: "${topOpp.title}" at ${topOpp.organization} (${topOpp.opportunityType}).` : ''} Make sure to verify eligibility and tailor a cover letter before marking applied.`,
      recommendedActions: [
        'Run AI Eligibility & Cover Letter Check on your top 2 matched openings',
        'Join 1 active Hackathon in Opportunity Hub to boost portfolio proof',
      ],
      nextBestAction: {
        title: 'Review Top Matched Opportunities',
        rationale: 'Apply to verified high-overlap internships and hackathons.',
        targetPage: 'opportunities',
        ctaLabel: 'Open Opportunity Hub',
        priority: 'Immediate',
        updatedAt: new Date().toISOString(),
      },
    };
  }

  if (low.includes('project')) {
    return {
      reply: `In Project Lab, finishing remaining milestones and publishing a clean GitHub README on "${twin.projects.find((p) => p.status !== 'Evaluated')?.title || twin.projects[0]?.title || twin.careerGoal}" directly raises your 20% Lab Projects readiness pillar and verifies missing skills like ${topGap}.`,
      recommendedActions: [
        'Complete your active Project Lab milestones and submit for evaluation',
        'Generate the GitHub README & open-source matches bundle',
      ],
      nextBestAction: {
        title: 'Advance Project Lab Build',
        rationale: 'Submitted & evaluated projects raise Skill Passport credibility.',
        targetPage: 'project-lab',
        ctaLabel: 'Open Project Lab',
        priority: 'Immediate',
        updatedAt: new Date().toISOString(),
      },
    };
  }

  return {
    reply: `Based on your live Digital Twin (${twin.readiness.overallScore}/100 readiness for ${twin.careerGoal}), your highest-leverage priorities are closing your "${topGap}" gap, advancing your active Project Lab milestone, and completing 1 targeted Mock Interview round before your next application deadline.`,
    recommendedActions: [
      `Bridge "${topGap}" in Skill Intelligence / Roadmap`,
      'Submit active Project Lab work for AI Evaluation',
      'Rehearse 1 Technical mock round in Interview Studio',
    ],
    nextBestAction: {
      title: `Close "${topGap}" Skill Gap`,
      rationale: `Targeting ${topGap} gives the fastest boost to ${twin.careerGoal} readiness.`,
      targetPage: 'assessment',
      ctaLabel: 'Open Skill Intelligence',
      priority: 'Immediate',
      updatedAt: new Date().toISOString(),
    },
  };
}

// 10B. Decision Support Fallback
export function fallbackDecisionSupport(
  twin: StudentTwin,
  optionA: string,
  optionB: string,
  decisionContext: string
): {
  recommendation: string;
  comparison: Array<{ criterion: string; optionANote: string; optionBNote: string }>;
  tradeoffs: string[];
} {
  const goalLow = twin.careerGoal.toLowerCase();
  const aLow = optionA.toLowerCase();
  const bLow = optionB.toLowerCase();
  const aMatchesGoal = goalLow.split(/\s+/).some((w) => w.length > 2 && aLow.includes(w));
  const bMatchesGoal = goalLow.split(/\s+/).some((w) => w.length > 2 && bLow.includes(w));

  const preferred =
    aMatchesGoal && !bMatchesGoal
      ? 'Option A'
      : bMatchesGoal && !aMatchesGoal
        ? 'Option B'
        : 'Option A';

  return {
    recommendation: `${preferred} offers stronger near-term leverage given your ${twin.readiness.overallScore}/100 Digital Twin baseline for ${twin.careerGoal} (${decisionContext || 'maximizing internship readiness'}). Pair your primary focus with lightweight weekend maintenance on the secondary option.`,
    comparison: [
      {
        criterion: 'Alignment with Current Skills',
        optionANote: aMatchesGoal
          ? `Directly compounds your existing ${twin.skills.slice(0, 3).map((s) => s.name).join(', ')} profile.`
          : `Requires ramping into adjacent tooling beyond your current primary stack.`,
        optionBNote: bMatchesGoal
          ? `Aligns closely with your recorded ${twin.careerGoal} foundations.`
          : `Broadens versatility, though requires extra baseline setup hours.`,
      },
      {
        criterion: 'Time to Internship Readiness',
        optionANote: `~8–10 weeks at ${twin.weeklyStudyHours} hrs/week when paired with 1 evaluated capstone.`,
        optionBNote: `~10–12 weeks depending on interview DSA & domain project depth.`,
      },
      {
        criterion: 'Portfolio & Resume Signal',
        optionANote: `Strong specialized narrative for targeted ${optionA.slice(0, 32)} roles.`,
        optionBNote: `Broadens fallback pool across generalist engineering & product teams.`,
      },
    ],
    tradeoffs: [
      `${preferred} maximizes short-term readiness momentum and leverages your existing Project Lab evidence.`,
      'Commit at least 4–6 consecutive weeks before switching focus so deliverables reach evaluated completion.',
    ],
  };
}
