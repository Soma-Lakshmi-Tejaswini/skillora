import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AgentExecutionRecord,
  AlertPreferences,
  NextBestAction,
  PeerProfile,
  PublicSharedProfile,
  ReadinessBreakdown,
  SkillRecord,
  SmartAlert,
  StudentTwin,
  TeamInvitation,
} from '../src/types/skillora.ts';
import {
  createExamplePeers,
  createExampleStudentTwin,
  EXAMPLE_GUEST_TOKEN,
  EXAMPLE_STUDENT_ID,
} from './exampleStudent.ts';

interface UserAuthRecord {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
}

interface StoreData {
  users: Record<string, UserAuthRecord>;
  twins: Record<string, StudentTwin>;
  sessions: Record<string, SessionRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DEFAULT_DB_FILE = path.join(DATA_DIR, 'skillora-db.json');

function resolveDbFile(): string {
  return process.env.SKILLORA_DB_FILE || DEFAULT_DB_FILE;
}

const ROLE_CORE_SKILLS: Record<string, string[]> = {
  'AI Engineer': ['Python', 'Machine Learning', 'LLM Prompting', 'PyTorch', 'REST APIs', 'SQL', 'Git'],
  'Software Developer': ['Java', 'Python', 'SQL', 'Data Structures', 'Git', 'REST APIs'],
  'Data Scientist': ['Python', 'SQL', 'Statistics', 'Machine Learning', 'Data Visualization', 'Pandas'],
  'Data Analyst': ['SQL', 'Python', 'Statistics', 'Data Visualization', 'Excel'],
  'Cybersecurity Analyst': ['Networking', 'Linux', 'Python', 'Security Fundamentals', 'OWASP'],
  'Cloud Engineer': ['Linux', 'Docker', 'CI/CD', 'AWS', 'Python', 'Kubernetes'],
  'UI/UX Designer': ['Figma', 'User Research', 'Wireframing', 'Design Systems', 'Prototyping'],
};

const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
  opportunityMatches: true,
  deadlinesAndInterviews: true,
  learningReminders: true,
  readinessAndSkills: true,
};

const BASE_AGENT_LOGS: Array<Pick<AgentExecutionRecord, 'agentId' | 'number' | 'name' | 'pillar' | 'responsibility'>> = [
  {
    agentId: 'career-discovery',
    number: 1,
    name: 'Career Discovery Agent',
    pillar: 'Pillar 1 · Discover Intelligence',
    responsibility: 'Analyzes personality, interests, strengths, technical & non-technical fit, and resume notes.',
  },
  {
    agentId: 'career-simulation',
    number: 2,
    name: 'Career Simulation Agent',
    pillar: 'Pillar 2 · Future Simulation',
    responsibility: 'Models multi-career trajectories, missing skills, learning effort, and What-If scenarios.',
  },
  {
    agentId: 'skill-gap',
    number: 3,
    name: 'Skill Gap Agent',
    pillar: 'Pillar 3 · Skill Intelligence',
    responsibility: 'Audits current skills against target career expectations and prioritizes critical gaps.',
  },
  {
    agentId: 'learning-strategy',
    number: 4,
    name: 'Learning Strategy Agent',
    pillar: 'Pillar 4 · Learning & Project Lab',
    responsibility: 'Builds adaptive 30/60/90-day roadmaps, video playlists, practice sessions, and project guides.',
  },
  {
    agentId: 'challenge-generator',
    number: 5,
    name: 'Challenge Generator Agent',
    pillar: 'Pillar 3 · Skill Intelligence',
    responsibility: 'Creates calibrated coding, technical, aptitude, and problem-solving challenges.',
  },
  {
    agentId: 'skill-evaluation',
    number: 6,
    name: 'Skill Evaluation Agent',
    pillar: 'Pillar 3 & 4 · Verification',
    responsibility: 'Evaluates challenges and Lab Projects, gives line-item feedback, and updates Skill Passport.',
  },
  {
    agentId: 'portfolio-intelligence',
    number: 7,
    name: 'Portfolio & Resume Intelligence Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Audits ATS resume fit, generates honest tailored resumes/cover letters, and builds public portfolios.',
  },
  {
    agentId: 'opportunity-matching',
    number: 8,
    name: 'Opportunity Matching Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Matches live job/internship postings against Digital Twin skills and checks eligibility.',
  },
  {
    agentId: 'interview-preparation',
    number: 9,
    name: 'Interview Preparation Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Conducts sequential Technical, HR, and Behavioral mock interviews with ideal answers.',
  },
  {
    agentId: 'central-career-intelligence',
    number: 10,
    name: 'Central Career Intelligence Agent',
    pillar: 'Pillar 6 · Career Intelligence',
    responsibility: 'Synthesizes full Digital Twin context, decision comparisons, mentor guidance, and Next Best Actions.',
  },
];

function createDefaultAgentLogs(): AgentExecutionRecord[] {
  return BASE_AGENT_LOGS.map((a) => ({
    ...a,
    status: 'Ready',
    runCount: 0,
  }));
}

export function computeReadiness(
  twin: StudentTwin,
  priorScoreOverride?: number,
  reasonHint?: string
): ReadinessBreakdown {
  // 1. Verified Skill Assessments (20%)
  const challengeCount = twin.challengeHistory.length;
  const avgChallengeScore =
    challengeCount > 0
      ? twin.challengeHistory.reduce((sum, c) => sum + c.score, 0) / challengeCount
      : 0;
  const breadthFactor = Math.min(1, challengeCount / 3);
  const assessmentComponent = Math.round(avgChallengeScore * (0.5 + 0.5 * breadthFactor));

  // 2. Practical Project Evidence (20%)
  const evaluatedProjects = twin.projects.filter((p) => p.status === 'Evaluated' && p.aiFeedback);
  const inProgressProjects = twin.projects.filter(
    (p) => p.status === 'In Progress' || p.status === 'Submitted'
  );
  let projectComponent = 0;
  if (evaluatedProjects.length > 0) {
    const avgProjScore =
      evaluatedProjects.reduce((sum, p) => sum + (p.aiFeedback?.score ?? 70), 0) /
      evaluatedProjects.length;
    const projectVolumeFactor = Math.min(1, evaluatedProjects.length / 2);
    projectComponent = Math.round(avgProjScore * (0.55 + 0.45 * projectVolumeFactor));
  } else if (inProgressProjects.length > 0) {
    const milestones = inProgressProjects.flatMap((p) => p.milestones);
    const doneMs = milestones.filter((m) => m.completed).length;
    projectComponent = milestones.length > 0 ? Math.min(40, 15 + Math.round((doneMs / milestones.length) * 25)) : 18;
  }

  // 3. Target-Role Core Skill Coverage (20%)
  const coreSkills = ROLE_CORE_SKILLS[twin.careerGoal] ?? ROLE_CORE_SKILLS['AI Engineer'];
  const skillMap = new Map<string, SkillRecord>();
  for (const sk of twin.skills) {
    skillMap.set(sk.name.toLowerCase(), sk);
  }
  let skillPoints = 0;
  for (const req of coreSkills) {
    const found = skillMap.get(req.toLowerCase());
    if (found) {
      const sourceMultiplier = found.source === 'Self-Reported' ? 0.68 : 1.0;
      skillPoints += Math.min(100, found.level) * sourceMultiplier;
    }
  }
  const skillCoverageComponent = Math.round(skillPoints / coreSkills.length);

  // 4. Learning Progress (15%)
  let learningComponent = 0;
  if (twin.roadmap) {
    const tasks = twin.roadmap.milestones.flatMap((m) => m.tasks);
    const doneTasks = tasks.filter((t) => t.completed).length;
    const taskPct = tasks.length > 0 ? (doneTasks / tasks.length) * 100 : 0;
    const videos = twin.roadmap.learningVideos ?? [];
    const watchedVideos = videos.filter((v) => v.watched).length;
    const videoPct = videos.length > 0 ? (watchedVideos / videos.length) * 100 : 0;
    const practiceScore = twin.roadmap.practiceSession?.lastScore ?? (twin.roadmap.practiceSession?.completed ? 80 : 0);
    learningComponent = Math.min(
      100,
      Math.round(taskPct * 0.55 + videoPct * 0.25 + practiceScore * 0.2 + 10)
    );
  }

  // 5. Mock Interview Performance (10%)
  let interviewComponent = 0;
  if (twin.interviewHistory.length > 0) {
    const avgInterview =
      twin.interviewHistory.reduce((sum, item) => sum + item.overallScore, 0) /
      twin.interviewHistory.length;
    const sessionFactor = Math.min(1, twin.interviewHistory.length / 2);
    interviewComponent = Math.round(avgInterview * (0.65 + 0.35 * sessionFactor));
  }

  // 6. Resume Quality (8%)
  let resumeComponent = 0;
  if (twin.resumeProfile) {
    resumeComponent = Math.max(
      25,
      Math.min(100, twin.resumeProfile.atsScore || (twin.resumeProfile.generatedDraft ? 78 : 50))
    );
  }

  // 7. Portfolio & Certifications Quality (7%)
  let portfolioComponent = 0;
  const featuredCount = twin.projects.filter((p) => p.addedToPortfolio || p.status === 'Evaluated').length;
  const certCount = twin.officialCertifications.length;
  if (twin.portfolio) {
    portfolioComponent = Math.min(100, 45 + Math.min(35, featuredCount * 15) + Math.min(20, certCount * 10));
  } else if (featuredCount > 0 || certCount > 0) {
    portfolioComponent = Math.min(60, featuredCount * 18 + certCount * 12);
  }

  const overallScore = Math.min(
    100,
    Math.round(
      assessmentComponent * 0.2 +
        projectComponent * 0.2 +
        skillCoverageComponent * 0.2 +
        learningComponent * 0.15 +
        interviewComponent * 0.1 +
        resumeComponent * 0.08 +
        portfolioComponent * 0.07
    )
  );

  const previousScore =
    typeof priorScoreOverride === 'number'
      ? priorScoreOverride
      : twin.readiness?.previousScore ?? twin.readiness?.overallScore ?? overallScore;
  const delta = overallScore - previousScore;

  let changeReason = reasonHint || twin.readiness?.changeReason || 'Calculated from your live Digital Twin evidence.';
  if (delta !== 0 && !reasonHint) {
    changeReason =
      delta > 0
        ? `Increased by +${delta} pts as new verified learning, assessment, or career assets were recorded.`
        : `Adjusted by ${delta} pts after target role or skill baseline updates.`;
  }

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendedActions: string[] = [];

  if (skillCoverageComponent >= 65) strengths.push(`Strong core skill alignment for ${twin.careerGoal} (${skillCoverageComponent}%)`);
  else {
    weaknesses.push(`Target-role core skill coverage is ${skillCoverageComponent}%`);
    recommendedActions.push(`Run Skill Gap Audit & complete challenges in missing ${twin.careerGoal} skills.`);
  }

  if (assessmentComponent >= 65) strengths.push(`Verified assessment performance (${assessmentComponent}/100)`);
  else {
    weaknesses.push(challengeCount === 0 ? 'No verified skill challenges completed yet' : `Assessment breadth/score (${assessmentComponent}/100) can be strengthened`);
    recommendedActions.push('Complete targeted coding or technical challenges in Skill Intelligence.');
  }

  if (projectComponent >= 65) strengths.push(`Practical project proof (${projectComponent}/100)`);
  else {
    weaknesses.push('Limited evaluated practical project evidence');
    recommendedActions.push('Build and submit an AI-evaluated project in Project Lab.');
  }

  if (learningComponent >= 55) strengths.push(`Consistent roadmap study progress (${learningComponent}%)`);
  else {
    weaknesses.push('Roadmap tasks or practice sessions need momentum');
    recommendedActions.push('Complete weekly learning tasks and practice exercises in Learning Lab.');
  }

  if (interviewComponent >= 65) strengths.push(`Interview readiness demonstrated (${interviewComponent}/100)`);
  else recommendedActions.push('Practice Technical & Behavioral rounds in AI Mock Interview.');

  if (resumeComponent >= 65) strengths.push(`ATS-analyzed resume profile (${resumeComponent}/100)`);
  else recommendedActions.push('Analyze or generate an ATS-checked resume in Resume & Cover Letter.');

  if (portfolioComponent >= 65) strengths.push(`Published portfolio & credentials (${portfolioComponent}/100)`);
  else recommendedActions.push('Curate featured projects in AI Portfolio Builder.');

  return {
    overallScore,
    previousScore,
    delta,
    changeReason,
    assessmentComponent,
    projectComponent,
    skillCoverageComponent,
    learningComponent,
    interviewComponent,
    resumeComponent,
    portfolioComponent,
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
    recommendedActions: recommendedActions.slice(0, 4),
    formulaDescription:
      '20% Skill Assessments + 20% Lab Projects + 20% Role Skill Coverage + 15% Learning Progress + 10% Mock Interviews + 8% Resume Quality + 7% Portfolio & Credentials',
    disclaimer:
      'Readiness scores are structured preparation estimates based on your recorded evidence in Skillora—never a guaranteed hiring outcome.',
  };
}

export function computeDeterministicNextAction(twin: StudentTwin): NextBestAction {
  const now = new Date().toISOString();
  if (!twin.onboarded) {
    return {
      title: 'Complete Student Profile Onboarding',
      rationale: 'Your education, current skills, and career goal calibrate all 10 AI agents.',
      targetPage: 'onboarding',
      ctaLabel: 'Complete Onboarding',
      priority: 'Immediate',
      updatedAt: now,
    };
  }
  if (!twin.discoveryResult) {
    return {
      title: 'Run AI Career Discovery Assessment',
      rationale:
        'Mapping your personality, technical strengths, and interests validates your best-fit career options.',
      targetPage: 'discovery',
      ctaLabel: 'Start Discovery',
      priority: 'Immediate',
      updatedAt: now,
    };
  }
  if (!twin.skillGapReport) {
    return {
      title: `Analyze Skill Gaps for ${twin.careerGoal}`,
      rationale:
        'Identify the exact missing and weak skills between your current Digital Twin and entry-level expectations.',
      targetPage: 'assessment',
      ctaLabel: 'Run Skill Gap Analysis',
      priority: 'Immediate',
      updatedAt: now,
    };
  }
  if (!twin.roadmap) {
    return {
      title: 'Generate Your Personalized Learning Roadmap',
      rationale: `Turn your ${twin.careerGoal} skill gaps into an adaptive 30/60/90-day study schedule.`,
      targetPage: 'roadmap',
      ctaLabel: 'Build Roadmap',
      priority: 'Immediate',
      updatedAt: now,
    };
  }
  if (twin.challengeHistory.length === 0) {
    return {
      title: 'Complete Your First AI Skill Challenge',
      rationale:
        'Passing a calibrated technical challenge converts self-reported skills into AI-assessed evidence on your Skill Passport.',
      targetPage: 'assessment',
      ctaLabel: 'Take Challenge',
      priority: 'Recommended',
      updatedAt: now,
    };
  }
  if (twin.projects.filter((p) => p.status === 'Evaluated').length === 0) {
    return {
      title: 'Build & Evaluate a Lab Project',
      rationale:
        'Practical project proof carries 20% of your Career Readiness Score and anchors your public portfolio.',
      targetPage: 'project-lab',
      ctaLabel: 'Open Project Lab',
      priority: 'Recommended',
      updatedAt: now,
    };
  }
  if (!twin.resumeProfile) {
    return {
      title: 'Audit or Build Your AI Resume',
      rationale:
        'Extract verified skills, check ATS keyword alignment, and create a tailored resume from your real Digital Twin.',
      targetPage: 'resume',
      ctaLabel: 'Open Resume Intelligence',
      priority: 'Recommended',
      updatedAt: now,
    };
  }
  if (!twin.portfolio) {
    return {
      title: 'Publish Your AI Portfolio Profile',
      rationale:
        'Synthesize your evaluated project work and Skill Passport into a shareable portfolio.',
      targetPage: 'portfolio',
      ctaLabel: 'Build Portfolio',
      priority: 'Recommended',
      updatedAt: now,
    };
  }
  if (twin.opportunities.length === 0) {
    return {
      title: 'Explore Matching Internships & Jobs',
      rationale:
        'Discover live opportunities matched to your Digital Twin skills and check eligibility.',
      targetPage: 'opportunities',
      ctaLabel: 'Find Opportunities',
      priority: 'Recommended',
      updatedAt: now,
    };
  }
  if (twin.interviewHistory.length === 0) {
    return {
      title: 'Practice a Role-Specific AI Mock Interview',
      rationale:
        'Simulate Technical, HR, and Behavioral rounds tailored to your target role before applying.',
      targetPage: 'interview',
      ctaLabel: 'Start Mock Interview',
      priority: 'Growth',
      updatedAt: now,
    };
  }
  return {
    title: 'Consult Your Central AI Career Mentor',
    rationale:
      'Review career analytics, compare decisions, or plan your next advanced skill milestone.',
    targetPage: 'mentor',
    ctaLabel: 'Ask Career Mentor',
    priority: 'Growth',
    updatedAt: now,
  };
}

function buildSyncedAlerts(twin: StudentTwin): SmartAlert[] {
  const existingMap = new Map<string, SmartAlert>(
    (twin.notifications ?? []).map((n) => [n.key, n])
  );
  const prefs = twin.alertPreferences ?? DEFAULT_ALERT_PREFERENCES;
  const now = new Date().toISOString();
  const todayMs = Date.now();
  const candidates: Array<Omit<SmartAlert, 'id' | 'read' | 'dismissed' | 'createdAt'>> = [];

  // 1. Upcoming interviews & deadlines from real saved Applications
  if (prefs.deadlinesAndInterviews) {
    for (const app of twin.applications) {
      if (app.interviewDate) {
        const dt = new Date(app.interviewDate).getTime();
        const diffDays = Math.ceil((dt - todayMs) / (1000 * 60 * 60 * 24));
        if (!Number.isNaN(diffDays) && diffDays >= -1 && diffDays <= 14) {
          candidates.push({
            key: `interview-${app.id}-${app.interviewDate}`,
            category: 'Upcoming Interview',
            severity: diffDays <= 2 ? 'High' : 'Medium',
            title: `Interview Scheduled: ${app.title}`,
            message: `${app.organization} interview on ${app.interviewDate}. Practice with a tailored mock round before then.`,
            actionLabel: 'Open Mock Interview',
            targetPage: 'interview',
          });
        }
      }
      if (app.deadlineDate && app.status === 'Saved') {
        const dt = new Date(app.deadlineDate).getTime();
        const diffDays = Math.ceil((dt - todayMs) / (1000 * 60 * 60 * 24));
        if (!Number.isNaN(diffDays) && diffDays >= 0 && diffDays <= 10) {
          candidates.push({
            key: `deadline-${app.id}-${app.deadlineDate}`,
            category: 'Deadline Reminder',
            severity: diffDays <= 3 ? 'High' : 'Medium',
            title: `Application Deadline Approaching: ${app.title}`,
            message: `${app.organization} saved deadline is ${app.deadlineDate} (${diffDays === 0 ? 'today' : `in ${diffDays} day(s)`}).`,
            actionLabel: 'Open Tracker',
            targetPage: 'applications',
          });
        }
      }
    }
  }

  // 2. High-match opportunities & missing qualification alerts from real analyses
  if (prefs.opportunityMatches) {
    for (const [oppId, analysis] of Object.entries(twin.opportunityAnalyses ?? {})) {
      const opp = twin.opportunities.find((o) => o.id === oppId);
      if (!opp) continue;
      if (analysis.matchScore >= 72) {
        candidates.push({
          key: `opp-match-${oppId}`,
          category: 'Opportunity Match',
          severity: 'Info',
          title: `Strong Match (${analysis.matchScore}%): ${opp.title}`,
          message: `${opp.organization} matches your ${twin.careerGoal} Digital Twin. Review eligibility and apply if interested.`,
          actionLabel: 'View Opportunity',
          targetPage: 'opportunities',
        });
      }
      if (analysis.missingSkills.length > 0 && !analysis.eligible) {
        candidates.push({
          key: `missing-qual-${oppId}`,
          category: 'Missing Qualification',
          severity: 'Medium',
          title: `Missing Skills for ${opp.title}`,
          message: `${opp.organization} requires ${analysis.missingSkills.slice(0, 3).join(', ')}. Close these gaps in Skill Intelligence.`,
          actionLabel: 'Practice Skills',
          targetPage: 'assessment',
        });
      }
    }
  }

  // 3. Learning progress reminders
  if (prefs.learningReminders && twin.roadmap) {
    const tasks = twin.roadmap.milestones.flatMap((m) => m.tasks);
    const remaining = tasks.filter((t) => !t.completed);
    if (remaining.length > 0) {
      candidates.push({
        key: `learning-next-${remaining[0].id}`,
        category: 'Learning Reminder',
        severity: 'Info',
        title: `Next Roadmap Task: ${remaining[0].title}`,
        message: `${remaining.length} study task(s) remain in your ${twin.roadmap.horizonDays}-day ${twin.roadmap.targetRole} plan.`,
        actionLabel: 'Open Learning Path',
        targetPage: 'roadmap',
      });
    }
  }

  // 4. Skill gap & Readiness milestone alerts
  if (prefs.readinessAndSkills) {
    if (twin.skillGapReport && twin.skillGapReport.missingSkills.length > 0) {
      const topGap = twin.skillGapReport.missingSkills[0];
      candidates.push({
        key: `gap-${twin.skillGapReport.targetRole}-${topGap.skill}`,
        category: 'Skill Improvement',
        severity: topGap.priority === 'Critical' ? 'High' : 'Medium',
        title: `Priority Skill to Strengthen: ${topGap.skill}`,
        message: `Your Skill Gap audit flagged ${topGap.skill} (${topGap.priority}) for ${twin.skillGapReport.targetRole}.`,
        actionLabel: 'Take Skill Challenge',
        targetPage: 'assessment',
      });
    }
    if (twin.readiness.overallScore >= 50) {
      const milestone = twin.readiness.overallScore >= 75 ? 75 : 50;
      candidates.push({
        key: `readiness-milestone-${milestone}`,
        category: 'Readiness Milestone',
        severity: 'Info',
        title: `Reached ${milestone}+ Readiness Tier (${twin.readiness.overallScore}/100)`,
        message: `Your verified skills, learning, and projects pushed your ${twin.careerGoal} preparation score to ${twin.readiness.overallScore}/100.`,
        actionLabel: 'View Readiness Breakdown',
        targetPage: 'dashboard',
      });
    }
  }

  // 5. Pending incoming team invitations
  const incomingPending = (twin.teamInvitations ?? []).filter(
    (inv) => inv.direction === 'incoming' && inv.status === 'Pending'
  );
  for (const inv of incomingPending) {
    candidates.push({
      key: `team-inv-${inv.id}`,
      category: 'Team Collaboration',
      severity: 'Medium',
      title: `Team Invite from ${inv.fromUserName}`,
      message: `Invited you as ${inv.proposedRole} for "${inv.projectTheme}".`,
      actionLabel: 'Respond in Peer Lab',
      targetPage: 'peers',
    });
  }

  // Merge with existing alerts preserving read/dismissed flags
  return candidates.slice(0, 18).map((c) => {
    const prev = existingMap.get(c.key);
    return {
      id: prev?.id ?? `al-${crypto.randomUUID()}`,
      key: c.key,
      category: c.category,
      severity: c.severity,
      title: c.title,
      message: c.message,
      actionLabel: c.actionLabel,
      targetPage: c.targetPage,
      read: prev?.read ?? false,
      dismissed: prev?.dismissed ?? false,
      createdAt: prev?.createdAt ?? now,
    };
  });
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class LocalStore {
  private data: StoreData;
  private readonly dbFile: string;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private isWriting = false;
  private pendingWrite = false;

  constructor(customDbFile?: string) {
    this.dbFile = customDbFile || resolveDbFile();
    this.data = this.load();
    this.ensureExampleRecords();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(this.dbFile)) {
        const raw = fs.readFileSync(this.dbFile, 'utf-8');
        const parsed = JSON.parse(raw) as StoreData;
        return {
          users: parsed.users ?? {},
          twins: parsed.twins ?? {},
          sessions: parsed.sessions ?? {},
        };
      }
    } catch {
      // Fresh store if unreadable
    }
    return { users: {}, twins: {}, sessions: {} };
  }

  private normalizeTwin(twin: StudentTwin): boolean {
    let changed = false;
    if (!Array.isArray(twin.opportunities)) {
      twin.opportunities = [];
      changed = true;
    }
    if (!Array.isArray(twin.opportunitySearchSources)) {
      twin.opportunitySearchSources = [];
      changed = true;
    }
    if (!Array.isArray(twin.projectSuggestions)) {
      twin.projectSuggestions = [];
      changed = true;
    }
    if (typeof twin.openToCollaborate !== 'boolean') {
      twin.openToCollaborate = true;
      changed = true;
    }
    if (typeof twin.contactShareConsent !== 'boolean') {
      twin.contactShareConsent = false;
      changed = true;
    }
    if (!twin.shareSlug) {
      twin.shareSlug = this.createShareSlug(twin.name);
      changed = true;
    }
    if (typeof twin.isPubliclyShared !== 'boolean') {
      twin.isPubliclyShared = true;
      changed = true;
    }
    if (twin.resumeProfile === undefined) {
      twin.resumeProfile = null;
      changed = true;
    }
    if (!Array.isArray(twin.coverLetters)) {
      twin.coverLetters = [];
      changed = true;
    }
    if (!Array.isArray(twin.teamInvitations)) {
      twin.teamInvitations = [];
      changed = true;
    }
    if (!Array.isArray(twin.notifications)) {
      twin.notifications = [];
      changed = true;
    }
    if (!twin.alertPreferences) {
      twin.alertPreferences = { ...DEFAULT_ALERT_PREFERENCES };
      changed = true;
    }
    if (!Array.isArray(twin.agentExecutionLogs) || twin.agentExecutionLogs.length !== BASE_AGENT_LOGS.length) {
      const prevMap = new Map((twin.agentExecutionLogs ?? []).map((a) => [a.agentId, a]));
      twin.agentExecutionLogs = BASE_AGENT_LOGS.map((base) => {
        const existing = prevMap.get(base.agentId);
        return existing ? { ...base, ...existing } : { ...base, status: 'Ready', runCount: 0 };
      });
      changed = true;
    }
    if (!Array.isArray(twin.readinessHistory)) {
      twin.readinessHistory = [
        {
          timestamp: twin.updatedAt || new Date().toISOString(),
          score: twin.readiness?.overallScore ?? 0,
          reason: 'Initial baseline snapshot',
        },
      ];
      changed = true;
    }
    return changed;
  }

  private ensureExampleRecords(): void {
    let changed = false;
    const template = createExampleStudentTwin();
    if (!this.data.twins[EXAMPLE_STUDENT_ID]) {
      this.data.twins[EXAMPLE_STUDENT_ID] = template;
      changed = true;
    } else {
      const existing = this.data.twins[EXAMPLE_STUDENT_ID];
      const existingOppIds = new Set(existing.opportunities.map((o) => o.id));
      for (const opp of template.opportunities) {
        const typeCount = existing.opportunities.filter(
          (o) => o.opportunityType === opp.opportunityType
        ).length;
        if (!existingOppIds.has(opp.id) && typeCount < 3) {
          existing.opportunities.push(opp);
          existingOppIds.add(opp.id);
          changed = true;
        }
      }
      if (existing.opportunitySearchSources.length === 0 && template.opportunitySearchSources.length > 0) {
        existing.opportunitySearchSources = template.opportunitySearchSources;
        changed = true;
      }
      for (const [k, v] of Object.entries(template.opportunityAnalyses)) {
        if (!existing.opportunityAnalyses[k]) {
          existing.opportunityAnalyses[k] = v;
          changed = true;
        }
      }
      if (template.companyInsights) {
        const prevInsights = existing.companyInsights ?? {};
        for (const [k, v] of Object.entries(template.companyInsights)) {
          if (!prevInsights[k]) {
            prevInsights[k] = v;
            changed = true;
          }
        }
        existing.companyInsights = prevInsights;
      }
      if (!existing.streamExplorerResult && template.streamExplorerResult) {
        existing.streamExplorerResult = template.streamExplorerResult;
        changed = true;
      }
      if (!existing.activeChallenge && existing.challengeHistory.length <= 2 && template.activeChallenge) {
        existing.activeChallenge = template.activeChallenge;
        changed = true;
      }
      if (template.projectSuggestions) {
        const existingSugIds = new Set((existing.projectSuggestions ?? []).map((s) => s.id));
        const list = existing.projectSuggestions ?? [];
        for (const sug of template.projectSuggestions) {
          if (!existingSugIds.has(sug.id) && list.length < 3) {
            list.push(sug);
            changed = true;
          }
        }
        existing.projectSuggestions = list;
      }
      if (template.projectDocs) {
        const docs = existing.projectDocs ?? {};
        for (const [k, v] of Object.entries(template.projectDocs)) {
          if (!docs[k]) {
            docs[k] = v;
            changed = true;
          }
        }
        existing.projectDocs = docs;
      }
      if (template.coverLetters) {
        const clIds = new Set((existing.coverLetters ?? []).map((c) => c.id));
        const list = existing.coverLetters ?? [];
        for (const cl of template.coverLetters) {
          if (!clIds.has(cl.id) && list.length < 2) {
            list.push(cl);
            changed = true;
          }
        }
        existing.coverLetters = list;
      }
      if (!existing.applications.some((a) => a.opportunityType === 'Hackathon')) {
        const appIds = new Set(existing.applications.map((a) => a.id));
        for (const appItem of template.applications) {
          if (!appIds.has(appItem.id)) {
            existing.applications.push(appItem);
            changed = true;
          }
        }
      }
      if (existing.roadmap && template.roadmap) {
        if ((existing.roadmap.learningVideos?.length ?? 0) < 4 && template.roadmap.learningVideos) {
          const vidIds = new Set((existing.roadmap.learningVideos ?? []).map((v) => v.id));
          const list = existing.roadmap.learningVideos ?? [];
          for (const vid of template.roadmap.learningVideos) {
            if (!vidIds.has(vid.id) && list.length < 4) {
              list.push(vid);
              changed = true;
            }
          }
          existing.roadmap.learningVideos = list;
        }
        if (!existing.roadmap.adaptiveNote && template.roadmap.adaptiveNote) {
          existing.roadmap.adaptiveNote = template.roadmap.adaptiveNote;
          existing.roadmap.lastAdaptedAt = template.roadmap.lastAdaptedAt;
          changed = true;
        }
      }
      if (!existing.linkedinProfile && template.linkedinProfile) {
        existing.linkedinProfile = template.linkedinProfile;
        changed = true;
      }
      if (!existing.weeklyActionPlan && template.weeklyActionPlan) {
        existing.weeklyActionPlan = template.weeklyActionPlan;
        changed = true;
      }
    }
    for (const peer of createExamplePeers()) {
      if (!this.data.twins[peer.id]) {
        this.data.twins[peer.id] = peer;
        changed = true;
      }
    }
    if (!this.data.sessions[EXAMPLE_GUEST_TOKEN]) {
      this.data.sessions[EXAMPLE_GUEST_TOKEN] = {
        token: EXAMPLE_GUEST_TOKEN,
        userId: EXAMPLE_STUDENT_ID,
        createdAt: new Date().toISOString(),
      };
      changed = true;
    }
    for (const twin of Object.values(this.data.twins)) {
      if (this.normalizeTwin(twin)) {
        changed = true;
      }
      twin.readiness = computeReadiness(twin);
      twin.notifications = buildSyncedAlerts(twin);
    }
    if (changed) {
      this.save();
    }
  }

  private createShareSlug(name: string): string {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'student';
    const suffix = crypto.randomBytes(3).toString('hex');
    return `${base}-${suffix}`;
  }

  private save(): void {
    if ((process.env.NODE_ENV === 'test' || process.env.VITEST) && !process.env.SKILLORA_DB_FILE) {
      return;
    }
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      void this.flushAsync();
    }, 50);
  }

  public async flushAsync(): Promise<void> {
    if (this.isWriting) {
      this.pendingWrite = true;
      return;
    }
    this.isWriting = true;
    try {
      const dir = path.dirname(this.dbFile);
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(this.dbFile, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to persist Skillora store:', err);
    } finally {
      this.isWriting = false;
      if (this.pendingWrite) {
        this.pendingWrite = false;
        void this.flushAsync();
      }
    }
  }

  public signup(name: string, email: string, password: string): { token: string; twin: StudentTwin } {
    const normalized = email.trim().toLowerCase();
    if (this.data.users[normalized]) {
      throw new Error('An account with this email already exists.');
    }
    const userId = `student-${crypto.randomUUID()}`;
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();

    this.data.users[normalized] = {
      id: userId,
      email: normalized,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
    };

    const newTwin: StudentTwin = {
      id: userId,
      email: normalized,
      name: name.trim(),
      onboarded: false,
      openToCollaborate: true,
      contactShareConsent: false,
      education: '',
      degree: '',
      year: '3rd Year',
      experienceLevel: 'Beginner',
      careerGoal: 'AI Engineer',
      interests: [],
      preferredLocation: 'Remote',
      preferredWorkMode: 'Any',
      weeklyStudyHours: 10,
      skills: [],
      officialCertifications: [],
      discoveryResult: null,
      simulationResult: null,
      skillGapReport: null,
      roadmap: null,
      activeChallenge: null,
      challengeHistory: [],
      projects: [],
      projectSuggestions: [],
      portfolio: null,
      resumeProfile: null,
      coverLetters: [],
      shareSlug: this.createShareSlug(name.trim()),
      isPubliclyShared: true,
      opportunities: [],
      opportunitySearchSources: [],
      opportunityAnalyses: {},
      applications: [],
      interviewHistory: [],
      journeyLog: [
        {
          id: `j-${crypto.randomUUID()}`,
          timestamp: now,
          dayLabel: 'Day 1',
          pillar: 'Profile',
          title: 'Joined Skillora',
          description: `Created Skillora student account for ${name.trim()}.`,
          readinessSnapshot: 0,
        },
      ],
      teamProposals: [],
      teamInvitations: [],
      mentorHistory: [
        {
          id: `m-${crypto.randomUUID()}`,
          role: 'assistant',
          content: `Welcome to Skillora, ${name.trim()}. Complete your profile onboarding so all 10 specialized AI agents can personalize your discovery, roadmap, projects, and live job matching.`,
          recommendedActions: ['Complete student profile onboarding'],
          timestamp: now,
        },
      ],
      notifications: [],
      alertPreferences: { ...DEFAULT_ALERT_PREFERENCES },
      agentExecutionLogs: createDefaultAgentLogs(),
      nextBestAction: {
        title: 'Complete Student Profile Onboarding',
        rationale: 'Tell Skillora about your degree, current skills, and career interests.',
        targetPage: 'onboarding',
        ctaLabel: 'Complete Onboarding',
        priority: 'Immediate',
        updatedAt: now,
      },
      readiness: {
        overallScore: 0,
        previousScore: 0,
        delta: 0,
        changeReason: 'Account created — complete onboarding to establish baseline.',
        assessmentComponent: 0,
        projectComponent: 0,
        skillCoverageComponent: 0,
        learningComponent: 0,
        interviewComponent: 0,
        resumeComponent: 0,
        portfolioComponent: 0,
        strengths: [],
        weaknesses: ['Complete onboarding and initial discovery assessment to start readiness tracking.'],
        recommendedActions: ['Complete Student Profile Onboarding'],
        formulaDescription:
          '20% Skill Assessments + 20% Lab Projects + 20% Role Skill Coverage + 15% Learning Progress + 10% Mock Interviews + 8% Resume Quality + 7% Portfolio & Credentials',
        disclaimer:
          'Readiness scores are structured preparation estimates based on your recorded evidence in Skillora—never a guaranteed hiring outcome.',
      },
      readinessHistory: [
        {
          timestamp: now,
          score: 0,
          reason: 'Account baseline created',
        },
      ],
      updatedAt: now,
    };

    this.data.twins[userId] = newTwin;
    const token = crypto.randomBytes(32).toString('hex');
    this.data.sessions[token] = { token, userId, createdAt: now };
    this.save();
    return { token, twin: newTwin };
  }

  public login(email: string, password: string): { token: string; twin: StudentTwin } {
    const normalized = email.trim().toLowerCase();
    const user = this.data.users[normalized];
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      throw new Error('Invalid email or password.');
    }
    const twin = this.data.twins[user.id];
    if (!twin) {
      throw new Error('Student profile record not found.');
    }
    this.normalizeTwin(twin);
    twin.readiness = computeReadiness(twin);
    twin.notifications = buildSyncedAlerts(twin);
    const token = crypto.randomBytes(32).toString('hex');
    this.data.sessions[token] = { token, userId: user.id, createdAt: new Date().toISOString() };
    this.save();
    return { token, twin };
  }

  public getSessionUser(token: string | undefined): StudentTwin | null {
    if (!token) return null;
    const session = this.data.sessions[token];
    if (!session) return null;
    const twin = this.data.twins[session.userId];
    if (!twin) return null;
    const changed = this.normalizeTwin(twin);
    if (changed || !twin.readiness || !Array.isArray(twin.notifications)) {
      twin.readiness = computeReadiness(twin);
      twin.notifications = buildSyncedAlerts(twin);
      this.save();
    }
    return twin;
  }

  public getExampleTwin(): StudentTwin {
    this.ensureExampleRecords();
    const twin = this.data.twins[EXAMPLE_STUDENT_ID];
    const changed = this.normalizeTwin(twin);
    if (changed || !twin.readiness || !Array.isArray(twin.notifications)) {
      twin.readiness = computeReadiness(twin);
      twin.notifications = buildSyncedAlerts(twin);
    }
    return twin;
  }

  public getExampleSession(): { token: string; twin: StudentTwin } {
    const twin = this.getExampleTwin();
    return { token: EXAMPLE_GUEST_TOKEN, twin };
  }

  public ensurePublicShare(userId: string, enabled?: boolean): StudentTwin {
    return this.updateTwin(userId, (twin) => {
      if (!twin.shareSlug) {
        twin.shareSlug = this.createShareSlug(twin.name);
      }
      twin.isPubliclyShared = typeof enabled === 'boolean' ? enabled : true;
      return twin;
    });
  }

  public getPublicProfileBySlug(slug: string): PublicSharedProfile | null {
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;
    const twin = Object.values(this.data.twins).find(
      (t) => t.shareSlug?.toLowerCase() === cleanSlug
    );
    if (!twin || twin.isPubliclyShared === false) return null;

    this.normalizeTwin(twin);
    const readiness = computeReadiness(twin);
    const featured = twin.projects.filter(
      (p) => p.addedToPortfolio || p.status === 'Evaluated'
    );
    const projectsToShare = (featured.length > 0 ? featured : twin.projects.slice(0, 4)).map((p) => ({
      id: p.id,
      title: p.title,
      level: p.level,
      targetRole: p.targetRole,
      description: p.description,
      technologies: p.technologies,
      status: p.status,
      aiFeedback: p.aiFeedback,
    }));

    return {
      shareSlug: twin.shareSlug!,
      name: twin.name,
      degree: twin.degree || twin.education,
      year: twin.year,
      experienceLevel: twin.experienceLevel,
      careerGoal: twin.careerGoal,
      interests: twin.interests,
      preferredLocation: twin.preferredLocation,
      preferredWorkMode: twin.preferredWorkMode,
      readiness,
      portfolio: twin.portfolio,
      skills: twin.skills,
      officialCertifications: twin.officialCertifications,
      projects: projectsToShare,
      challengeCount: twin.challengeHistory.length,
      recentChallenges: twin.challengeHistory.slice(0, 6).map((c) => ({
        challengeTitle: c.challengeTitle,
        targetSkill: c.targetSkill,
        category: c.category,
        score: c.score,
        passed: c.passed,
        evaluatedAt: c.evaluatedAt,
      })),
      journeyHighlights: twin.journeyLog.slice(-6).reverse(),
      updatedAt: twin.updatedAt,
    };
  }

  public logout(token: string | undefined): void {
    if (token && token !== EXAMPLE_GUEST_TOKEN && this.data.sessions[token]) {
      delete this.data.sessions[token];
      this.save();
    }
  }

  public getCollaboratingPeers(excludeUserId: string): PeerProfile[] {
    return Object.values(this.data.twins)
      .filter((t) => t.id !== excludeUserId && t.onboarded && t.openToCollaborate)
      .map((t) => ({
        id: t.id,
        name: t.name,
        degree: t.degree || t.education,
        year: t.year,
        careerGoal: t.careerGoal,
        skills: t.skills.map((s) => s.name),
        interests: t.interests,
        openToCollaborate: t.openToCollaborate,
        contactShareConsent: Boolean(t.contactShareConsent),
        contactEmail: t.contactShareConsent ? t.email : undefined,
      }));
  }

  public sendTeamInvitation(
    fromUserId: string,
    input: { toUserId: string; projectTheme: string; proposedRole: string; message?: string }
  ): StudentTwin {
    const sender = this.data.twins[fromUserId];
    const recipient = this.data.twins[input.toUserId];
    if (!sender || !recipient) {
      throw new Error('Target peer account could not be found.');
    }
    if (!recipient.openToCollaborate) {
      throw new Error(`${recipient.name} is currently not open for collaboration.`);
    }
    this.normalizeTwin(sender);
    this.normalizeTwin(recipient);
    const now = new Date().toISOString();
    const inviteId = `inv-${crypto.randomUUID()}`;

    const outgoing: TeamInvitation = {
      id: inviteId,
      direction: 'outgoing',
      fromUserId: sender.id,
      fromUserName: sender.name,
      toUserId: recipient.id,
      toUserName: recipient.name,
      projectTheme: input.projectTheme,
      proposedRole: input.proposedRole,
      message: input.message?.trim() || `Would you like to collaborate on "${input.projectTheme}" as ${input.proposedRole}?`,
      status: 'Pending',
      createdAt: now,
    };

    const incoming: TeamInvitation = {
      ...outgoing,
      direction: 'incoming',
    };

    recipient.teamInvitations = [incoming, ...(recipient.teamInvitations ?? [])];
    recipient.notifications = buildSyncedAlerts(recipient);
    recipient.updatedAt = now;

    return this.updateTwin(fromUserId, (twin) => {
      twin.teamInvitations = [outgoing, ...(twin.teamInvitations ?? [])];
      this.appendJourneyEvent(twin, {
        pillar: 'Peers',
        title: `Sent Team Invitation to ${recipient.name}`,
        description: `Proposed ${input.proposedRole} role for project "${input.projectTheme}".`,
      });
      return twin;
    });
  }

  public respondToTeamInvitation(
    userId: string,
    invitationId: string,
    decision: 'Accepted' | 'Declined'
  ): StudentTwin {
    const now = new Date().toISOString();
    let pairedSenderId: string | null = null;
    let inviteTheme = '';
    let recipientName = '';

    const updated = this.updateTwin(userId, (twin) => {
      const inv = (twin.teamInvitations ?? []).find((i) => i.id === invitationId);
      if (!inv) throw new Error('Invitation not found.');
      inv.status = decision;
      inv.respondedAt = now;
      pairedSenderId = inv.fromUserId === userId ? inv.toUserId : inv.fromUserId;
      inviteTheme = inv.projectTheme;
      recipientName = twin.name;
      if (decision === 'Accepted') {
        this.appendJourneyEvent(twin, {
          pillar: 'Peers',
          title: `Accepted Team Invitation (${inviteTheme})`,
          description: `Joined project collaboration with ${inv.fromUserName}.`,
        });
      }
      return twin;
    });

    if (pairedSenderId && this.data.twins[pairedSenderId]) {
      const peerTwin = this.data.twins[pairedSenderId];
      this.normalizeTwin(peerTwin);
      const counterpart = (peerTwin.teamInvitations ?? []).find((i) => i.id === invitationId);
      if (counterpart) {
        counterpart.status = decision;
        counterpart.respondedAt = now;
        if (decision === 'Accepted') {
          this.appendJourneyEvent(peerTwin, {
            pillar: 'Peers',
            title: `${recipientName} Accepted Team Invite`,
            description: `Confirmed collaboration on "${inviteTheme}".`,
          });
        }
        peerTwin.notifications = buildSyncedAlerts(peerTwin);
        peerTwin.updatedAt = now;
        this.save();
      }
    }

    return updated;
  }

  public recordAgentExecution(
    userId: string,
    agentId: string,
    lastTask: string,
    lastResultSummary: string
  ): StudentTwin {
    return this.updateTwin(userId, (twin) => {
      this.normalizeTwin(twin);
      const now = new Date().toISOString();
      const target = twin.agentExecutionLogs?.find((a) => a.agentId === agentId);
      if (target) {
        target.status = 'Completed';
        target.runCount = (target.runCount ?? 0) + 1;
        target.lastTask = lastTask;
        target.lastResultSummary = lastResultSummary;
        target.lastRunAt = now;
      }
      return twin;
    });
  }

  public updateTwin(
    userId: string,
    updater: (twin: StudentTwin) => StudentTwin,
    reasonHint?: string
  ): StudentTwin {
    const current = this.data.twins[userId];
    if (!current) {
      throw new Error('Student profile not found.');
    }
    this.normalizeTwin(current);
    const oldScore = current.readiness?.overallScore ?? 0;
    const next = updater(current);
    this.normalizeTwin(next);
    next.readiness = computeReadiness(next, oldScore, reasonHint);
    const now = new Date().toISOString();
    if (!Array.isArray(next.readinessHistory)) next.readinessHistory = [];
    const lastHist = next.readinessHistory[next.readinessHistory.length - 1];
    if (!lastHist || lastHist.score !== next.readiness.overallScore) {
      next.readinessHistory.push({
        timestamp: now,
        score: next.readiness.overallScore,
        reason: next.readiness.changeReason,
      });
      if (next.readinessHistory.length > 40) {
        next.readinessHistory = next.readinessHistory.slice(-40);
      }
    }
    next.nextBestAction = computeDeterministicNextAction(next);
    next.notifications = buildSyncedAlerts(next);
    next.updatedAt = now;
    this.data.twins[userId] = next;
    this.save();
    return next;
  }

  public appendJourneyEvent(
    twin: StudentTwin,
    event: {
      pillar: StudentTwin['journeyLog'][number]['pillar'];
      title: string;
      description: string;
    }
  ): StudentTwin {
    const stepNum = twin.journeyLog.length + 1;
    const dayLabel =
      stepNum === 1
        ? 'Day 1'
        : stepNum <= 4
          ? `Day ${stepNum}`
          : `Week ${Math.ceil((stepNum - 1) / 3)}`;

    const readiness = computeReadiness(twin).overallScore;
    twin.journeyLog.push({
      id: `j-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString(),
      dayLabel,
      pillar: event.pillar,
      title: event.title,
      description: event.description,
      readinessSnapshot: readiness,
    });
    return twin;
  }
}

export const store = new LocalStore();
