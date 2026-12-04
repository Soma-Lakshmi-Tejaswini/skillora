import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import {
  fallbackAdaptiveSchedule,
  fallbackCentralMentor,
  fallbackCoverLetter,
  fallbackDecisionSupport,
  fallbackDiscoveryResult,
  fallbackEvaluateChallenge,
  fallbackGenerateChallenge,
  fallbackInteractiveQuestion,
  fallbackInteractiveSynthesis,
  fallbackInterviewEvaluate,
  fallbackInterviewQuestion,
  fallbackLearningRoadmap,
  fallbackOpportunityMatch,
  fallbackParseCustomOpportunity,
  fallbackPortfolioProfile,
  fallbackPracticeEvaluation,
  fallbackPracticeSession,
  fallbackProjectEvaluation,
  fallbackProjectGuide,
  fallbackProjectIdea,
  fallbackProjectSuggestions,
  fallbackResumeAnalyze,
  fallbackResumeBuild,
  fallbackResumeJobMatch,
  fallbackSimulationResult,
  fallbackSkillGapReport,
  fallbackTeamFormation,
} from './agentFallbacks.ts';
import { getCommunityOpportunitiesForRole } from './careerOsExtras.ts';
import type {
  AgentDescriptor,
  ChallengeEvaluation,
  ChallengeItem,
  CoverLetterRecord,
  DiscoveryInteractiveResponse,
  DiscoveryQaTurn,
  DiscoveryResult,
  ExperienceLevel,
  GeneratedResumeDraft,
  GroundedSourceLink,
  InterviewEvaluation,
  InterviewRoundType,
  LabProject,
  LearningRoadmap,
  NextBestAction,
  OpportunityItem,
  OpportunityKind,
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
import {
  buildFallbackOpportunityFromRaw,
  fetchLivePostingsForCareer,
} from './liveJobs.ts';

const MODEL_NAME = 'gemini-3.1-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

function getOptionalAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function runAiOrFallback<T>(
  aiTask: (ai: GoogleGenAI) => Promise<T>,
  fallbackTask: () => T
): Promise<T> {
  const ai = getOptionalAiClient();
  if (!ai) {
    return fallbackTask();
  }
  try {
    return await aiTask(ai);
  } catch {
    return fallbackTask();
  }
}

function humanizeGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  let extractedMessage = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
    if (parsed?.error?.message) {
      extractedMessage = parsed.error.message;
    }
  } catch {
    // Keep raw text when not JSON
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return 'Gemini API key is invalid or unauthorized. Please verify your key in Settings > Secrets.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return `Gemini API quota/rate limit reached: ${extractedMessage}`;
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return 'Gemini AI service is experiencing temporary high demand (503). Please retry in a few seconds.';
  }
  const errName = err instanceof Error ? err.name : '';
  if (
    errName === 'AbortError' ||
    raw.toLowerCase().includes('aborted') ||
    raw.toLowerCase().includes('timed out')
  ) {
    return 'The AI service took too long to respond and timed out. Please retry in a moment.';
  }
  return extractedMessage;
}

async function callWithTimeout(
  ai: GoogleGenAI,
  params: GenerateContentParameters,
  timeoutMs = 20000
): Promise<GenerateContentResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let raceTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      ai.models.generateContent({
        ...params,
        config: {
          ...params.config,
          abortSignal: controller.signal,
        },
      }),
      new Promise<never>((_, reject) => {
        raceTimer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs + 250);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (raceTimer) clearTimeout(raceTimer);
  }
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: GenerateContentParameters
): Promise<GenerateContentResponse> {
  let lastError: unknown;
  const fastParams: GenerateContentParameters = {
    ...params,
    model: MODEL_NAME,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      ...params.config,
    },
  };

  try {
    return await callWithTimeout(ai, fastParams, 25000);
  } catch (err) {
    lastError = err;
    const errName = err instanceof Error ? err.name : '';
    const msg = err instanceof Error ? err.message : String(err);
    const lowMsg = msg.toLowerCase();
    const isTransient =
      errName === 'AbortError' ||
      lowMsg.includes('abort') ||
      lowMsg.includes('timed out') ||
      msg.includes('503') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('high demand') ||
      msg.includes('fetch failed') ||
      msg.includes('404') ||
      msg.includes('NOT_FOUND');
    if (!isTransient) {
      throw new Error(humanizeGeminiError(err));
    }
  }

  // Fallback to gemini-4-hydrogen (ThinkingLevel.LOW) with 503 retry
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fallbackConfig = { ...fastParams.config };
      fallbackConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      return await callWithTimeout(
        ai,
        {
          ...fastParams,
          model: FALLBACK_MODEL,
          config: fallbackConfig,
        },
        28000
      );
    } catch (fallbackErr) {
      lastError = fallbackErr;
      const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      if (attempt === 0 && (fbMsg.includes('503') || fbMsg.includes('429') || fbMsg.includes('UNAVAILABLE'))) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw new Error(humanizeGeminiError(fallbackErr ?? lastError));
    }
  }

  throw new Error(humanizeGeminiError(lastError));
}

function summarizeTwinContext(twin: StudentTwin): string {
  const skillsSummary =
    twin.skills.length > 0
      ? twin.skills.map((s) => `${s.name} (${s.level}/100, ${s.source})`).join(', ')
      : 'None listed yet';
  const projectsSummary =
    twin.projects.length > 0
      ? twin.projects
          .map((p) => `${p.title} [${p.level}, ${p.status}${p.aiFeedback ? `, score ${p.aiFeedback.score}/100` : ''}]`)
          .join('; ')
      : 'No lab projects completed yet';
  const challengesSummary =
    twin.challengeHistory.length > 0
      ? twin.challengeHistory
          .slice(-5)
          .map((c) => `${c.targetSkill} (${c.score}/100, ${c.difficulty})`)
          .join('; ')
      : 'No challenges completed yet';
  const interviewsSummary =
    twin.interviewHistory.length > 0
      ? `${twin.interviewHistory.length} completed (latest: ${twin.interviewHistory[0].interviewType} ${twin.interviewHistory[0].overallScore}/100)`
      : 'No mock interviews completed yet';
  const resumeSummary = twin.resumeProfile
    ? `ATS ${twin.resumeProfile.atsScore}/100 | Extracted skills: ${twin.resumeProfile.extractedSkills.slice(0, 8).join(', ') || 'None'}`
    : 'No resume analyzed yet';
  const roadmapTasks = twin.roadmap?.milestones.flatMap((m) => m.tasks) ?? [];
  const doneTasks = roadmapTasks.filter((t) => t.completed).length;

  return [
    `Student: ${twin.name} (${twin.degree || twin.education}, ${twin.year})`,
    `Experience Level: ${twin.experienceLevel}`,
    `Current Career Goal: ${twin.careerGoal}`,
    `Interests: ${twin.interests.join(', ') || 'Not specified'}`,
    `Preferred Work Mode & Location: ${twin.preferredWorkMode} in ${twin.preferredLocation || 'Any'}`,
    `Weekly Study Hours: ${twin.weeklyStudyHours} hrs/week`,
    `Current Readiness Score: ${twin.readiness.overallScore}/100 (Assessments: ${twin.readiness.assessmentComponent}, Projects: ${twin.readiness.projectComponent}, Skill Coverage: ${twin.readiness.skillCoverageComponent}, Learning: ${twin.readiness.learningComponent ?? 0}, Interviews: ${twin.readiness.interviewComponent ?? 0}, Resume: ${twin.readiness.resumeComponent ?? 0}, Portfolio: ${twin.readiness.portfolioComponent ?? 0})`,
    `Skills: ${skillsSummary}`,
    `Missing Skills from Gap Audit: ${twin.skillGapReport?.missingSkills.map((m) => m.skill).join(', ') || 'Not audited yet'}`,
    `Roadmap Progress: ${twin.roadmap ? `${doneTasks}/${roadmapTasks.length} tasks done (${twin.roadmap.horizonDays}-day)` : 'No roadmap yet'}`,
    `Completed Challenges: ${challengesSummary}`,
    `Lab Projects: ${projectsSummary}`,
    `Resume Intelligence: ${resumeSummary}`,
    `Mock Interviews: ${interviewsSummary}`,
    `Official Certifications: ${twin.officialCertifications.map((c) => `${c.title} (${c.issuer})`).join(', ') || 'None'}`,
    `Applications Tracked: ${twin.applications.length}`,
  ].join('\n');
}

function parseJsonSafe<T>(raw: string | undefined, fallbackMsg: string): T {
  if (!raw) throw new Error(fallbackMsg);
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

export const AGENT_REGISTRY: AgentDescriptor[] = [
  {
    id: 'career-discovery',
    number: 1,
    name: 'Career Discovery Agent',
    pillar: 'Pillar 1 · Discover Intelligence',
    responsibility: 'Analyzes personality traits, talents, interests, and resume text to recommend aligned careers with transparent rationale.',
    endpoint: '/api/agents/discovery',
  },
  {
    id: 'career-simulation',
    number: 2,
    name: 'Career Simulation Agent',
    pillar: 'Pillar 2 · Future Simulation',
    responsibility: 'Simulates and compares career trajectories and What-If scenarios with milestones, opportunities, and realistic challenges.',
    endpoint: '/api/agents/simulate',
  },
  {
    id: 'skill-gap',
    number: 3,
    name: 'Skill Gap Agent',
    pillar: 'Pillar 3 · Skill Intelligence',
    responsibility: 'Compares the Digital Twin against target career expectations to highlight missing and weak skills.',
    endpoint: '/api/agents/skill-gap',
  },
  {
    id: 'learning-strategy',
    number: 4,
    name: 'Learning Strategy Agent',
    pillar: 'Pillar 4 · Learning & Project Lab',
    responsibility: 'Synthesizes prioritized 90-day learning roadmaps and realistic weekly study schedules.',
    endpoint: '/api/agents/roadmap',
  },
  {
    id: 'challenge-generator',
    number: 5,
    name: 'Challenge Generator Agent',
    pillar: 'Pillar 3 · Skill Intelligence',
    responsibility: 'Crafts adaptive coding, aptitude, technical, and problem-solving challenges matched to current skill depth.',
    endpoint: '/api/agents/challenge/generate',
  },
  {
    id: 'skill-evaluation',
    number: 6,
    name: 'Skill Evaluation Agent',
    pillar: 'Pillar 3 & 4 · Assessment & Project Lab',
    responsibility: 'Evaluates challenge answers and project submissions, explains gaps, and updates verified skill scores.',
    endpoint: '/api/agents/challenge/evaluate',
  },
  {
    id: 'portfolio-intelligence',
    number: 7,
    name: 'Portfolio Intelligence Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Transforms completed projects and Skill Passport evidence into crisp, recruiter-ready portfolio copy.',
    endpoint: '/api/agents/portfolio',
  },
  {
    id: 'opportunity-matching',
    number: 8,
    name: 'Opportunity Matching Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Evaluates eligibility, skill alignment, resume fit, and cover letters against live search-grounded and user-submitted opportunities.',
    endpoint: '/api/agents/opportunity/match',
  },
  {
    id: 'interview-preparation',
    number: 9,
    name: 'Interview Preparation Agent',
    pillar: 'Pillar 5 · Professional Growth',
    responsibility: 'Runs Technical and HR mock interviews, scores accuracy, clarity, and confidence, and produces improvement plans.',
    endpoint: '/api/agents/interview/evaluate',
  },
  {
    id: 'central-career-intelligence',
    number: 10,
    name: 'Central Career Intelligence Agent',
    pillar: 'Pillar 6 · Career Intelligence Agent',
    responsibility: 'Coordinates the student Digital Twin, answers mentor questions with memory, compares decisions, and picks Next Best Actions.',
    endpoint: '/api/agents/mentor',
  },
];

// AGENT 1: Career Discovery Agent (Clear Role-Interest Assessment)
export async function runDiscoveryAgent(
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
): Promise<DiscoveryResult> {
  const rolesList = (input.interestedRoles ?? []).filter((r) => r.trim().length > 0);
  return runAiOrFallback(
    async (ai) => {
      const combinedNotes = [
        input.resumeOrProjectNotes,
        twin.resumeProfile?.rawText ? `Saved Resume Extract:\n${twin.resumeProfile.rawText.slice(0, 1200)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Analyze this student profile and their Role-Interest Discovery Assessment to evaluate personality, aptitude, strengths, weaknesses, technical & non-technical abilities, and recommend the best career paths with starter roadmaps.
Student Context:
${summarizeTwinContext(twin)}

Discovery Assessment Responses:
- Roles Student Is Interested In: ${rolesList.length > 0 ? rolesList.join(', ') : 'Open to best matching tech roles'}
- Why Those Roles Appeal to Them: ${input.roleMotivation || 'Exploring practical fit and long-term growth'}
- Work Style Preference: ${input.workStyle}
- Problem Solving Preference: ${input.problemPreference}
- Collaboration Style: ${input.teamPreference}
- Favorite Domains/Topics: ${input.favoriteTopics}
- Resume / Past Project Notes: ${combinedNotes || 'None provided'}

Return:
- personalityArchetype, strengths (3-4), weaknesses (2-3 candid gaps/risks), growthAreas (3-4), interestClusters
- interestAptitudeAnalysis (1 concise paragraph tying interests and problem-solving aptitude together)
- technicalAbilitySummary (honest analysis of current technical capabilities)
- nonTechnicalAbilitySummary (communication, collaboration, execution, adaptability analysis)
- resumeInsights (specific insights from resume/projects or how to highlight early work)
- 4 ranked career recommendations with fitScore (0-100), whyRecommended, coreSkills, entryOutlook, and 3-phase starter roadmapPhases.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 1: Career Discovery Agent. Provide grounded, encouraging, analytical career discovery insights and actionable starter roadmaps in structured JSON. Never fabricate past credentials.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personalityArchetype: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
              growthAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
              interestClusters: { type: Type.ARRAY, items: { type: Type.STRING } },
              interestAptitudeAnalysis: { type: Type.STRING },
              technicalAbilitySummary: { type: Type.STRING },
              nonTechnicalAbilitySummary: { type: Type.STRING },
              resumeInsights: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    matchScore: { type: Type.INTEGER },
                    fitSummary: { type: Type.STRING },
                    whyRecommended: { type: Type.ARRAY, items: { type: Type.STRING } },
                    coreSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    entryOutlook: { type: Type.STRING },
                    roadmapPhases: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          phase: { type: Type.STRING },
                          focus: { type: Type.STRING },
                          outcome: { type: Type.STRING },
                        },
                        required: ['phase', 'focus', 'outcome'],
                      },
                    },
                  },
                  required: [
                    'role',
                    'matchScore',
                    'fitSummary',
                    'whyRecommended',
                    'coreSkills',
                    'entryOutlook',
                    'roadmapPhases',
                  ],
                },
              },
            },
            required: [
              'personalityArchetype',
              'strengths',
              'weaknesses',
              'growthAreas',
              'interestClusters',
              'interestAptitudeAnalysis',
              'technicalAbilitySummary',
              'nonTechnicalAbilitySummary',
              'recommendations',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<DiscoveryResult, 'completedAt'>>(
        response.text,
        'Career Discovery Agent returned an empty response.'
      );
      return {
        ...parsed,
        mode: 'clear-role-assessment',
        selectedRolesAnalyzed: rolesList,
        completedAt: new Date().toISOString(),
      };
    },
    () => fallbackDiscoveryResult(twin, input)
  );
}

// AGENT 1B: Interactive "Stuck In?" Question Generator
export async function runInteractiveDiscoveryQuestionAgent(
  twin: StudentTwin,
  history: DiscoveryQaTurn[]
): Promise<DiscoveryInteractiveResponse> {
  return runAiOrFallback(
    async (ai) => {
      const userAnswersCount = history.filter((t) => t.role === 'user').length;
      const nextNumber = userAnswersCount + 1;
      const transcript =
        history.length > 0
          ? history
              .map((t) => `${t.role === 'ai' ? 'AI Question' : 'Student Answer'}: ${t.content}`)
              .join('\n')
          : 'No questions asked yet. Ask Question 1.';

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `You are guiding a student who clicked "Stuck in?" because they are unsure which career path suits them best.
Student Context:
${summarizeTwinContext(twin)}

Conversation So Far:
${transcript}

Ask interactive Discovery Question #${nextNumber} (out of 5) to understand their genuine interests, curiosity triggers, problem-solving preferences, creative vs analytical leanings, or real-world impact goals.
- Make the question conversational, specific, and build naturally on their previous answer if one exists.
- Provide 4 distinct, realistic quickOptions (short phrases) they can pick OR replace with their own typed answer.
- Do not repeat questions already asked.`,
        config: {
          systemInstruction:
            'You are Skillora Interactive Career Guide. Ask insightful, non-jargon discovery questions one at a time to uncover authentic career interests.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              quickOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['question', 'quickOptions'],
          },
        },
      });

      const parsed = parseJsonSafe<{ question: string; quickOptions: string[] }>(
        response.text,
        'Interactive Discovery Agent could not generate the next question.'
      );
      return {
        question: parsed.question,
        quickOptions: parsed.quickOptions.slice(0, 4),
        questionNumber: nextNumber,
        readyToSynthesize: userAnswersCount >= 3,
      };
    },
    () => fallbackInteractiveQuestion(history)
  );
}

// AGENT 1C: Interactive "Stuck In?" Career & Roadmap Synthesizer
export async function runInteractiveDiscoverySynthesisAgent(
  twin: StudentTwin,
  history: DiscoveryQaTurn[]
): Promise<DiscoveryResult> {
  return runAiOrFallback(
    async (ai) => {
      const transcript = history
        .map((t) => `${t.role === 'ai' ? 'AI' : 'Student'}: ${t.content}`)
        .join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Analyze this student's interactive Career Discovery Q&A answers to understand their true interests and recommend matching career options with concrete roadmaps.
Student Context:
${summarizeTwinContext(twin)}

Interactive Q&A Transcript:
${transcript}

Synthesize:
1. A concise personalityArchetype describing how they think and create.
2. resumeInsights explaining clearly what the AI understood about their interests and motivations from their answers.
3. Key strengths, growthAreas, and interestClusters.
4. 4 distinct, well-matched career recommendations ordered by matchScore (0-100), each with fitSummary, whyRecommended (tying directly back to their Q&A answers), coreSkills, entryOutlook, and a 3-stage roadmapPhases array (phase, focus, outcome) showing how to get started.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 1: Interactive Career Discovery Synthesizer. Understand the student deeply from their answers and produce tailored career options with practical starter roadmaps.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personalityArchetype: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              growthAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
              interestClusters: { type: Type.ARRAY, items: { type: Type.STRING } },
              resumeInsights: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    matchScore: { type: Type.INTEGER },
                    fitSummary: { type: Type.STRING },
                    whyRecommended: { type: Type.ARRAY, items: { type: Type.STRING } },
                    coreSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    entryOutlook: { type: Type.STRING },
                    roadmapPhases: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          phase: { type: Type.STRING },
                          focus: { type: Type.STRING },
                          outcome: { type: Type.STRING },
                        },
                        required: ['phase', 'focus', 'outcome'],
                      },
                    },
                  },
                  required: [
                    'role',
                    'matchScore',
                    'fitSummary',
                    'whyRecommended',
                    'coreSkills',
                    'entryOutlook',
                    'roadmapPhases',
                  ],
                },
              },
            },
            required: [
              'personalityArchetype',
              'strengths',
              'growthAreas',
              'interestClusters',
              'resumeInsights',
              'recommendations',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<DiscoveryResult, 'completedAt'>>(
        response.text,
        'Interactive Discovery Agent returned an empty synthesis.'
      );
      return {
        ...parsed,
        mode: 'stuck-interactive',
        completedAt: new Date().toISOString(),
      };
    },
    () => fallbackInteractiveSynthesis(twin, history)
  );
}

// AGENT 2: Career Simulation Agent
export async function runSimulationAgent(
  twin: StudentTwin,
  input: {
    careersToCompare: string[];
    weeklyHours: number;
    whatIfFocus: string;
  }
): Promise<SimulationResult> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Simulate and compare these career paths under a What-If scenario.
Student Context:
${summarizeTwinContext(twin)}

Careers to Compare: ${input.careersToCompare.join(', ')}
What-If Weekly Study Commitment: ${input.weeklyHours} hours/week
What-If Strategy / Focus: ${input.whatIfFocus || 'Balanced theory, coding practice, and portfolio projects'}

For each career, provide:
- estimatedMonthsToReady (explicitly exploratory estimate, not guaranteed)
- readinessDelta (+points)
- requiredSkills and missingSkills (compared against the student's current Digital Twin skills)
- learningEffortBreakdown (concise estimate of total study hours & hardest learning curve)
- alternativeCareers (2 adjacent roles using overlapping skills)
- 4 sequential milestones, opportunities, and real challenges.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 2: Career Simulation Agent. Model comparative career pathways and What-If learning scenarios responsibly. Explicitly frame outcomes as exploratory estimates, never guaranteed hiring or salary predictions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenarioSummary: { type: Type.STRING },
              disclaimer: { type: Type.STRING },
              paths: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    careerTitle: { type: Type.STRING },
                    estimatedMonthsToReady: { type: Type.INTEGER },
                    readinessDelta: { type: Type.INTEGER },
                    requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    learningEffortBreakdown: { type: Type.STRING },
                    alternativeCareers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    milestones: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          stage: { type: Type.STRING },
                          timeframe: { type: Type.STRING },
                          focus: { type: Type.STRING },
                          outcome: { type: Type.STRING },
                        },
                        required: ['stage', 'timeframe', 'focus', 'outcome'],
                      },
                    },
                    opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
                    challenges: { type: Type.ARRAY, items: { type: Type.STRING } },
                    outlookNote: { type: Type.STRING },
                  },
                  required: [
                    'careerTitle',
                    'estimatedMonthsToReady',
                    'readinessDelta',
                    'requiredSkills',
                    'missingSkills',
                    'learningEffortBreakdown',
                    'alternativeCareers',
                    'milestones',
                    'opportunities',
                    'challenges',
                    'outlookNote',
                  ],
                },
              },
            },
            required: ['scenarioSummary', 'disclaimer', 'paths'],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<SimulationResult, 'generatedAt' | 'weeklyHoursAssumed'>>(
        response.text,
        'Career Simulation Agent returned an empty response.'
      );
      return {
        ...parsed,
        weeklyHoursAssumed: input.weeklyHours,
        generatedAt: new Date().toISOString(),
      };
    },
    () => fallbackSimulationResult(twin, input)
  );
}

// AGENT 3: Skill Gap Agent
export async function runSkillGapAgent(
  twin: StudentTwin,
  targetRole: string
): Promise<SkillGapReport> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Perform a structured skill gap analysis comparing this student's Digital Twin against entry-level / internship expectations for ${targetRole}.
Student Context:
${summarizeTwinContext(twin)}

Identify strong skills (already at solid level), weak skills (partially learned, needs deeper proof), and missing skills (critical or high priority for ${targetRole}).`,
        config: {
          systemInstruction:
            'You are Skillora Agent 3: Skill Gap Agent. Accurately audit current vs required role competencies and prioritize actionable gaps.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              coveragePercent: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              strongSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              weakSkills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skill: { type: Type.STRING },
                    currentLevel: { type: Type.INTEGER },
                    targetLevel: { type: Type.INTEGER },
                    priority: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ['skill', 'currentLevel', 'targetLevel', 'priority', 'reason', 'recommendedAction'],
                },
              },
              missingSkills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skill: { type: Type.STRING },
                    currentLevel: { type: Type.INTEGER },
                    targetLevel: { type: Type.INTEGER },
                    priority: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                  },
                  required: ['skill', 'currentLevel', 'targetLevel', 'priority', 'reason', 'recommendedAction'],
                },
              },
            },
            required: ['coveragePercent', 'summary', 'strongSkills', 'weakSkills', 'missingSkills'],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<SkillGapReport, 'targetRole' | 'generatedAt'>>(
        response.text,
        'Skill Gap Agent returned an empty response.'
      );
      return {
        ...parsed,
        targetRole,
        generatedAt: new Date().toISOString(),
      };
    },
    () => fallbackSkillGapReport(twin, targetRole)
  );
}

// AGENT 4: Learning Strategy Agent
export async function runLearningStrategyAgent(
  twin: StudentTwin,
  input: { targetRole: string; horizonDays: number; weeklyHours: number }
): Promise<LearningRoadmap> {
  return runAiOrFallback<LearningRoadmap>(
    async (ai) => {
      const gapContext = twin.skillGapReport
        ? `Missing Skills: ${twin.skillGapReport.missingSkills.map((s) => s.skill).join(', ')}; Weak Skills: ${twin.skillGapReport.weakSkills.map((s) => s.skill).join(', ')}`
        : 'No prior skill gap report; infer gaps from student skills vs target role.';

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Create a personalized ${input.horizonDays}-day learning roadmap and weekly study schedule for ${input.targetRole} at ${input.weeklyHours} hours/week.
Student Context:
${summarizeTwinContext(twin)}
Known Skill Gaps: ${gapContext}

Produce:
1. 3 concise phases with 3 focused tasks each (crisp task titles and short resource hints).
2. A compact 5-day weekly study schedule.
3. 5 curated learningVideos mapped across those phases (topic, realistic channel/platform name like freeCodeCamp, CS50, Fireship, Tech With Tim, StatQuest, etc., short durationLabel like "28 min", and an exact YouTube searchQuery).
4. 1 starter practiceSession tied to Phase 1 (skillFocus, concise hands-on prompt, starterHint, and 3 keyConcepts).`,
        config: {
          systemInstruction:
            'You are Skillora Agent 4: Learning Strategy Agent. Build practical, concise, milestone-driven learning roadmaps with curated study videos and an interactive practice exercise.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: { type: Type.STRING },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phase: { type: Type.STRING },
                    title: { type: Type.STRING },
                    targetSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          durationHours: { type: Type.INTEGER },
                          resourceHint: { type: Type.STRING },
                        },
                        required: ['title', 'durationHours', 'resourceHint'],
                      },
                    },
                  },
                  required: ['phase', 'title', 'targetSkills', 'tasks'],
                },
              },
              weeklySchedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    focus: { type: Type.STRING },
                    hours: { type: Type.NUMBER },
                    activityType: { type: Type.STRING },
                  },
                  required: ['day', 'focus', 'hours', 'activityType'],
                },
              },
              learningVideos: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    channelOrPlatform: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    phaseTitle: { type: Type.STRING },
                    durationLabel: { type: Type.STRING },
                    searchQuery: { type: Type.STRING },
                  },
                  required: ['title', 'channelOrPlatform', 'topic', 'phaseTitle', 'durationLabel', 'searchQuery'],
                },
              },
              practiceSession: {
                type: Type.OBJECT,
                properties: {
                  phaseTitle: { type: Type.STRING },
                  skillFocus: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  starterHint: { type: Type.STRING },
                  keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['phaseTitle', 'skillFocus', 'prompt', 'starterHint', 'keyConcepts'],
              },
            },
            required: ['overview', 'milestones', 'weeklySchedule', 'learningVideos', 'practiceSession'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        overview: string;
        milestones: Array<{
          phase: string;
          title: string;
          targetSkills: string[];
          tasks: Array<{ title: string; durationHours: number; resourceHint: string }>;
        }>;
        weeklySchedule: LearningRoadmap['weeklySchedule'];
        learningVideos: Array<{
          title: string;
          channelOrPlatform: string;
          topic: string;
          phaseTitle: string;
          durationLabel: string;
          searchQuery: string;
        }>;
        practiceSession: {
          phaseTitle: string;
          skillFocus: string;
          prompt: string;
          starterHint: string;
          keyConcepts: string[];
        };
      }>(response.text, 'Learning Strategy Agent returned an empty response.');

      return {
        targetRole: input.targetRole,
        horizonDays: input.horizonDays,
        weeklyHours: input.weeklyHours,
        generatedAt: new Date().toISOString(),
        overview: parsed.overview,
        milestones: parsed.milestones.map((m, idx) => ({
          id: `ms-${idx + 1}`,
          phase: m.phase,
          title: m.title,
          targetSkills: m.targetSkills,
          tasks: m.tasks.map((t, tIdx) => ({
            id: `task-${idx + 1}-${tIdx + 1}`,
            title: t.title,
            durationHours: t.durationHours,
            resourceHint: t.resourceHint,
            completed: false,
          })),
        })),
        weeklySchedule: parsed.weeklySchedule,
        learningVideos: (parsed.learningVideos ?? []).map((v, idx) => ({
          id: `vid-${Date.now()}-${idx + 1}`,
          title: v.title,
          channelOrPlatform: v.channelOrPlatform,
          topic: v.topic,
          phaseTitle: v.phaseTitle,
          durationLabel: v.durationLabel,
          searchQuery: v.searchQuery,
          watched: false,
        })),
        practiceSession: parsed.practiceSession
          ? {
              id: `prac-${Date.now()}`,
              phaseTitle: parsed.practiceSession.phaseTitle,
              skillFocus: parsed.practiceSession.skillFocus,
              prompt: parsed.practiceSession.prompt,
              starterHint: parsed.practiceSession.starterHint,
              keyConcepts: parsed.practiceSession.keyConcepts ?? [],
              completed: false,
            }
          : null,
      };
    },
    () => fallbackLearningRoadmap(twin, input)
  );
}

// AGENT 4B: Roadmap Practice Session Generator
export async function runRoadmapPracticeGeneratorAgent(
  twin: StudentTwin,
  input: { phaseTitle: string; skillFocus: string }
): Promise<RoadmapPracticeSession> {
  return runAiOrFallback<RoadmapPracticeSession>(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Create a crisp, practical hands-on practice session for this student's roadmap phase.
Student Role: ${twin.careerGoal} (${twin.experienceLevel})
Roadmap Phase: ${input.phaseTitle}
Skill Focus: ${input.skillFocus}

Give a clear exercise/coding/design prompt solvable in 10 minutes, 1 starterHint, and 3 keyConcepts.`,
        config: {
          systemInstruction:
            'You are Skillora Practice Coach. Create focused, practical roadmap exercises.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              starterHint: { type: Type.STRING },
              keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['prompt', 'starterHint', 'keyConcepts'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        prompt: string;
        starterHint: string;
        keyConcepts: string[];
      }>(response.text, 'Practice generator returned an empty response.');

      return {
        id: `prac-${Date.now()}`,
        phaseTitle: input.phaseTitle,
        skillFocus: input.skillFocus,
        prompt: parsed.prompt,
        starterHint: parsed.starterHint,
        keyConcepts: parsed.keyConcepts,
        completed: false,
      };
    },
    () => fallbackPracticeSession(input)
  );
}

// AGENT 4C: Roadmap Practice Session Evaluator
export async function runRoadmapPracticeEvaluatorAgent(
  twin: StudentTwin,
  practice: RoadmapPracticeSession,
  submittedAnswer: string
): Promise<{ score: number; passed: boolean; feedback: string }> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Evaluate this student's roadmap practice answer.
Phase: ${practice.phaseTitle} | Skill: ${practice.skillFocus}
Prompt: ${practice.prompt}
Key Concepts Expected: ${practice.keyConcepts.join(', ')}
Student Level: ${twin.experienceLevel}

Student Answer:
${submittedAnswer}

Score from 0 to 100 (passed=true if score >= 65) and provide concise constructive feedback explaining what worked and what to refine.`,
        config: {
          systemInstruction:
            'You are Skillora Practice Evaluator. Grade fairly and provide clear, encouraging learning feedback.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              passed: { type: Type.BOOLEAN },
              feedback: { type: Type.STRING },
            },
            required: ['score', 'passed', 'feedback'],
          },
        },
      });

      const parsed = parseJsonSafe<{ score: number; passed: boolean; feedback: string }>(
        response.text,
        'Practice evaluator returned an empty response.'
      );
      return {
        score: Math.max(0, Math.min(100, parsed.score)),
        passed: parsed.passed,
        feedback: parsed.feedback,
      };
    },
    () => fallbackPracticeEvaluation(practice, submittedAnswer)
  );
}

// AGENT 4F: Adaptive Roadmap Schedule Rebalancer
export async function runAdaptiveRoadmapScheduleAgent(
  twin: StudentTwin,
  roadmap: LearningRoadmap,
  missedSummary?: string
): Promise<{
  weeklySchedule: LearningRoadmap['weeklySchedule'];
  adaptiveNote: string;
  recommendedNextTopics: string[];
}> {
  return runAiOrFallback(
    async (ai) => {
      const pendingTasks = roadmap.milestones
        .flatMap((m) =>
          m.tasks
            .filter((t) => !t.completed)
            .map((t) => `[${m.phase}] ${t.title} (${t.durationHours}h)`)
        )
        .slice(0, 8);
      const doneCount = roadmap.milestones.flatMap((m) => m.tasks).filter((t) => t.completed).length;

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Adapt this student's study schedule because they missed or delayed some tasks and need a realistic recovery plan.
Student Role: ${roadmap.targetRole} (${twin.experienceLevel})
Available Weekly Study Hours: ${roadmap.weeklyHours} hrs/week
Completed Tasks So Far: ${doneCount}
Remaining Pending Tasks:
${pendingTasks.join('\n') || 'All initial tasks completed — suggest next advanced topics.'}
Missed / Constraint Note: ${missedSummary || 'Student fell behind by 3-5 hours this week and needs prioritized catch-up pacing.'}

Return:
1. A re-balanced 5-day weeklySchedule (activityType must be one of "Theory", "Coding Practice", "Project Lab", or "Review") prioritizing high-leverage pending tasks without exceeding ${roadmap.weeklyHours} hrs/week.
2. adaptiveNote explaining concisely how the schedule was adjusted.
3. recommendedNextTopics (3 next learning topics tailored to their Digital Twin and gaps).`,
        config: {
          systemInstruction:
            'You are Skillora Agent 4: Adaptive Learning Strategist. Rebalance missed study blocks realistically without burnout.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weeklySchedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    focus: { type: Type.STRING },
                    hours: { type: Type.NUMBER },
                    activityType: { type: Type.STRING },
                  },
                  required: ['day', 'focus', 'hours', 'activityType'],
                },
              },
              adaptiveNote: { type: Type.STRING },
              recommendedNextTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['weeklySchedule', 'adaptiveNote', 'recommendedNextTopics'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        weeklySchedule: LearningRoadmap['weeklySchedule'];
        adaptiveNote: string;
        recommendedNextTopics: string[];
      }>(response.text, 'Adaptive scheduler returned an empty response.');

      return parsed;
    },
    () => fallbackAdaptiveSchedule(roadmap, missedSummary)
  );
}

// AGENT 5: Challenge Generator Agent
export async function runChallengeGeneratorAgent(
  twin: StudentTwin,
  input: {
    category: ChallengeItem['category'];
    targetSkill: string;
    difficulty: ChallengeItem['difficulty'];
  }
): Promise<ChallengeItem> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Generate an adaptive ${input.difficulty} ${input.category} challenge focused on "${input.targetSkill}" for a student targeting ${twin.careerGoal}.
Student Context:
${summarizeTwinContext(twin)}

Make the prompt concise, practical, and solvable in a text/code editor box (e.g., write a function/SQL query, design a system/pipeline, or debug/reason through a scenario). Include 1 helpful hint and 3 clear evaluation criteria.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 5: Challenge Generator Agent. Create realistic, unambiguous technical and problem-solving challenges calibrated to student ability.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              prompt: { type: Type.STRING },
              starterHint: { type: Type.STRING },
              evaluationCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'prompt', 'starterHint', 'evaluationCriteria'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        title: string;
        prompt: string;
        starterHint: string;
        evaluationCriteria: string[];
      }>(response.text, 'Challenge Generator Agent returned an empty response.');

      return {
        id: `chg-${Date.now()}`,
        title: parsed.title,
        category: input.category,
        difficulty: input.difficulty,
        targetSkill: input.targetSkill,
        prompt: parsed.prompt,
        starterHint: parsed.starterHint,
        evaluationCriteria: parsed.evaluationCriteria,
        createdAt: new Date().toISOString(),
      };
    },
    () => fallbackGenerateChallenge(twin, input)
  );
}

// AGENT 6A: Skill Evaluation Agent (Challenges)
export async function runChallengeEvaluationAgent(
  twin: StudentTwin,
  challenge: ChallengeItem,
  submittedAnswer: string
): Promise<ChallengeEvaluation> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Evaluate the student's submission for this skill challenge.
Challenge Title: ${challenge.title}
Category: ${challenge.category} | Target Skill: ${challenge.targetSkill} | Difficulty: ${challenge.difficulty}
Prompt: ${challenge.prompt}
Criteria: ${challenge.evaluationCriteria.join('; ')}

Student Submission:
${submittedAnswer}

Student Baseline: ${twin.experienceLevel} targeting ${twin.careerGoal}.
Score fairly from 0 to 100. Mark passed=true if score >= 65. Explain any mistakes or omissions clearly, provide actionable improvement steps, and compute a skillDelta between 0 and 18 based on performance.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 6: Skill Evaluation Agent. Grade student technical work rigorously yet constructively. Never give 90+ to empty or irrelevant answers.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              passed: { type: Type.BOOLEAN },
              feedbackSummary: { type: Type.STRING },
              mistakeExplanations: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvementSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              skillDelta: { type: Type.INTEGER },
            },
            required: [
              'score',
              'passed',
              'feedbackSummary',
              'mistakeExplanations',
              'improvementSteps',
              'skillDelta',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<{
        score: number;
        passed: boolean;
        feedbackSummary: string;
        mistakeExplanations: string[];
        improvementSteps: string[];
        skillDelta: number;
      }>(response.text, 'Skill Evaluation Agent returned an empty response.');

      return {
        challengeId: challenge.id,
        challengeTitle: challenge.title,
        targetSkill: challenge.targetSkill,
        category: challenge.category,
        difficulty: challenge.difficulty,
        submittedAnswer,
        score: Math.max(0, Math.min(100, parsed.score)),
        passed: parsed.passed,
        feedbackSummary: parsed.feedbackSummary,
        mistakeExplanations: parsed.mistakeExplanations,
        improvementSteps: parsed.improvementSteps,
        skillDelta: Math.max(0, Math.min(20, parsed.skillDelta)),
        evaluatedAt: new Date().toISOString(),
      };
    },
    () => fallbackEvaluateChallenge(challenge, submittedAnswer)
  );
}

// AGENT 4/6: Generate Project Lab Blueprint
export async function runProjectIdeaAgent(
  twin: StudentTwin,
  input: { level: LabProject['level']; focusArea: string }
): Promise<LabProject> {
  return runAiOrFallback<LabProject>(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Design a practical, portfolio-worthy ${input.level} project blueprint for a student targeting ${twin.careerGoal}.
Student Context:
${summarizeTwinContext(twin)}
Requested Focus Area: ${input.focusArea || twin.careerGoal}

Include a crisp project title, 3 concrete learning/engineering objectives, architectural description, 4-5 key technologies, and 4 step-by-step build milestones with implementation guidance.`,
        config: {
          systemInstruction:
            'You are Skillora Learning & Project Lab Architect. Design realistic, resume-grade hands-on projects with clear objectives and milestones.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    guidance: { type: Type.STRING },
                  },
                  required: ['title', 'guidance'],
                },
              },
            },
            required: ['title', 'description', 'objectives', 'technologies', 'milestones'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        title: string;
        description: string;
        objectives: string[];
        technologies: string[];
        milestones: Array<{ title: string; guidance: string }>;
      }>(response.text, 'Project Lab generator returned an empty response.');

      return {
        id: `proj-${Date.now()}`,
        title: parsed.title,
        level: input.level,
        targetRole: twin.careerGoal,
        description: parsed.description,
        objectives: parsed.objectives ?? [],
        technologies: parsed.technologies,
        milestones: parsed.milestones.map((m, idx) => ({
          id: `pm-${idx + 1}`,
          title: m.title,
          guidance: m.guidance,
          completed: false,
        })),
        status: 'In Progress',
        guideHistory: [],
        addedToPortfolio: false,
        createdAt: new Date().toISOString(),
      };
    },
    () => fallbackProjectIdea(twin, input)
  );
}

// AGENT 4D: Interest-Based Project Suggestions
export async function runProjectSuggestionsAgent(
  twin: StudentTwin,
  interestFocus?: string
): Promise<ProjectSuggestionItem[]> {
  return runAiOrFallback(
    async (ai) => {
      const interestsText =
        interestFocus?.trim() ||
        twin.interests.join(', ') ||
        twin.discoveryResult?.interestClusters.join(', ') ||
        twin.careerGoal;

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Suggest 3 tailored engineering project ideas based directly on this student's personal interests, target role, and skill level.
Student Context:
${summarizeTwinContext(twin)}
Highlighted Student Interests: ${interestsText}

For each of the 3 project suggestions, provide a crisp title, recommended level (Beginner/Intermediate/Advanced), a focusArea string, concise summary, matchedInterests array, 3-4 technologies, and estimatedDuration (e.g., "1-2 weeks").`,
        config: {
          systemInstruction:
            'You are Skillora Project Discovery Architect. Suggest exciting, realistic projects matched specifically to the student interests.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                level: { type: Type.STRING },
                focusArea: { type: Type.STRING },
                summary: { type: Type.STRING },
                matchedInterests: { type: Type.ARRAY, items: { type: Type.STRING } },
                technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
                estimatedDuration: { type: Type.STRING },
              },
              required: ['title', 'level', 'focusArea', 'summary', 'matchedInterests', 'technologies', 'estimatedDuration'],
            },
          },
        },
      });

      const parsed = parseJsonSafe<
        Array<{
          title: string;
          level: string;
          focusArea: string;
          summary: string;
          matchedInterests: string[];
          technologies: string[];
          estimatedDuration: string;
        }>
      >(response.text, 'Project suggestions generator returned an empty response.');

      const normalizeLevel = (val: string): LabProject['level'] => {
        const low = val.toLowerCase();
        if (low.includes('adv')) return 'Advanced';
        if (low.includes('inter')) return 'Intermediate';
        return 'Beginner';
      };

      return parsed.slice(0, 3).map((item, idx) => ({
        id: `psug-${Date.now()}-${idx + 1}`,
        title: item.title,
        level: normalizeLevel(item.level),
        focusArea: item.focusArea,
        summary: item.summary,
        matchedInterests: item.matchedInterests,
        technologies: item.technologies,
        estimatedDuration: item.estimatedDuration,
      }));
    },
    () => fallbackProjectSuggestions(twin, interestFocus)
  );
}

// AGENT 4E: Interactive Project Help & Build Guide
export async function runProjectGuideHelperAgent(
  twin: StudentTwin,
  project: LabProject,
  question: string
): Promise<ProjectGuideEntry> {
  return runAiOrFallback(
    async (ai) => {
      const completedMs = project.milestones.filter((m) => m.completed).map((m) => m.title);
      const nextMs = project.milestones.find((m) => !m.completed)?.title ?? 'Final polish & evaluation';

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Help and guide this student on their active Project Lab build.
Project: ${project.title} (${project.level})
Description: ${project.description}
Technologies: ${project.technologies.join(', ')}
Completed Milestones: ${completedMs.join(', ') || 'None yet'}
Next Milestone: ${nextMs}
Student Level: ${twin.experienceLevel}

Student Request / Question:
${question}

Give clear, practical, step-by-step help: a concise guidance paragraph plus 3-5 concrete actionable steps or starter code snippets (stepsOrCode).`,
        config: {
          systemInstruction:
            'You are Skillora Project Lab Mentor. Give actionable, beginner-accessible, concrete build guidance and starter patterns without overwhelming jargon.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              guidance: { type: Type.STRING },
              stepsOrCode: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['guidance', 'stepsOrCode'],
          },
        },
      });

      const parsed = parseJsonSafe<{ guidance: string; stepsOrCode: string[] }>(
        response.text,
        'Project build guide returned an empty response.'
      );
      return {
        id: `pguide-${Date.now()}`,
        question,
        guidance: parsed.guidance,
        stepsOrCode: parsed.stepsOrCode,
        createdAt: new Date().toISOString(),
      };
    },
    () => fallbackProjectGuide(project, question)
  );
}

// AGENT 6B: Skill Evaluation Agent (Project Lab Submission)
export async function runProjectEvaluationAgent(
  twin: StudentTwin,
  project: LabProject,
  submissionNotes: string,
  submissionCodeOrRepo: string
): Promise<NonNullable<LabProject['aiFeedback']>> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Evaluate this student's submitted project work.
Project Title: ${project.title} (${project.level} · ${project.targetRole})
Description: ${project.description}
Expected Technologies: ${project.technologies.join(', ')}
Completed Milestones: ${project.milestones.filter((m) => m.completed).length} / ${project.milestones.length}

Student Submission Summary:
${submissionNotes}

Code / Architecture / Repo Snippet:
${submissionCodeOrRepo || 'No code snippet attached'}

Student Context: ${twin.name} (${twin.careerGoal})

Score from 0 to 100, list 2-3 specific technical strengths, 2-3 constructive improvements, and the skills clearly demonstrated by this submission.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 6: Skill Evaluation Agent. Assess practical engineering projects fairly, highlighting architecture, code clarity, and real demonstrated skills.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              skillsDemonstrated: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['score', 'strengths', 'improvements', 'skillsDemonstrated'],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<NonNullable<LabProject['aiFeedback']>, 'evaluatedAt'>>(
        response.text,
        'Project evaluation returned an empty response.'
      );
      return {
        score: Math.max(0, Math.min(100, parsed.score)),
        strengths: parsed.strengths,
        improvements: parsed.improvements,
        skillsDemonstrated: parsed.skillsDemonstrated,
        evaluatedAt: new Date().toISOString(),
      };
    },
    () => fallbackProjectEvaluation(project, submissionNotes, submissionCodeOrRepo)
  );
}

// AGENT 7: Portfolio Intelligence Agent
export async function runPortfolioAgent(twin: StudentTwin): Promise<PortfolioProfile> {
  return runAiOrFallback(
    async (ai) => {
      const portfolioProjects = twin.projects.filter(
        (p) => p.addedToPortfolio || p.status === 'Evaluated'
      );
      const projectListText =
        portfolioProjects.length > 0
          ? portfolioProjects
              .map(
                (p) =>
                  `- ${p.title} (${p.level}): ${p.description} | Tech: ${p.technologies.join(', ')} | Eval Score: ${p.aiFeedback?.score ?? 'In Progress'}`
              )
              .join('\n')
          : 'No evaluated projects added yet; summarize student skills and learning momentum.';

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Generate a crisp, recruiter-ready professional portfolio profile for this student.
Student Context:
${summarizeTwinContext(twin)}

Projects to Showcase:
${projectListText}

Verified Challenges Count: ${twin.challengeHistory.length}
Official Certifications: ${twin.officialCertifications.map((c) => c.title).join(', ') || 'None'}

Produce a concise 1-line headline, a 2-3 sentence professional bio grounded ONLY in actual skills/projects above, and 3-4 verified highlight statements.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 7: Portfolio Intelligence Agent. Write crisp, honest, impactful portfolio copy grounded strictly in verified student work.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              bio: { type: Type.STRING },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['headline', 'bio', 'highlights'],
          },
        },
      });

      const parsed = parseJsonSafe<{ headline: string; bio: string; highlights: string[] }>(
        response.text,
        'Portfolio Intelligence Agent returned an empty response.'
      );
      return {
        headline: parsed.headline,
        bio: parsed.bio,
        featuredProjectIds: portfolioProjects.map((p) => p.id),
        highlights: parsed.highlights,
        lastGeneratedAt: new Date().toISOString(),
      };
    },
    () => fallbackPortfolioProfile(twin)
  );
}

// AGENT 7B: AI Resume Intelligence (Extraction & ATS Compatibility Audit)
export async function runResumeAnalyzeAgent(
  twin: StudentTwin,
  rawText: string,
  fileName?: string
): Promise<ResumeProfile> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Analyze this student's resume text honestly for ATS compatibility targeting "${twin.careerGoal}".
Target Career Goal: ${twin.careerGoal} (${twin.experienceLevel})
Uploaded File Name: ${fileName || 'Pasted Resume Text'}

Resume Text:
${rawText.slice(0, 7000)}

Extract:
1. extractedSkills: ONLY skills actually evidenced in the resume text.
2. extractedExperience: concise bullet points summarizing real projects, education, internships, or experience found in the text (never invent any employer or title).
3. atsScore (0-100): fair ATS compatibility score for ${twin.careerGoal}.
4. missingKeywords: 4-6 key role keywords for ${twin.careerGoal} missing from the resume text.
5. strengths: 2-3 clear resume strengths.
6. suggestions: 3-5 concrete, honest improvement suggestions.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 7: Resume Intelligence Auditor. Analyze resumes strictly based on provided text. Never fabricate degrees, employers, metrics, or credentials.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              extractedExperience: { type: Type.ARRAY, items: { type: Type.STRING } },
              atsScore: { type: Type.INTEGER },
              missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'extractedSkills',
              'extractedExperience',
              'atsScore',
              'missingKeywords',
              'strengths',
              'suggestions',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<
        Omit<ResumeProfile, 'rawText' | 'fileName' | 'jobMatch' | 'generatedDraft' | 'updatedAt'>
      >(response.text, 'Resume Intelligence Agent returned an empty response.');

      return {
        fileName,
        rawText,
        extractedSkills: parsed.extractedSkills ?? [],
        extractedExperience: parsed.extractedExperience ?? [],
        atsScore: Math.max(0, Math.min(100, parsed.atsScore)),
        missingKeywords: parsed.missingKeywords ?? [],
        strengths: parsed.strengths ?? [],
        suggestions: parsed.suggestions ?? [],
        jobMatch: twin.resumeProfile?.jobMatch ?? null,
        generatedDraft: twin.resumeProfile?.generatedDraft ?? null,
        updatedAt: new Date().toISOString(),
      };
    },
    () => fallbackResumeAnalyze(twin, rawText, fileName)
  );
}

// AGENT 7C: Job-Specific Resume Matcher
export async function runResumeJobMatchAgent(
  twin: StudentTwin,
  resumeText: string,
  input: { targetRole: string; companyName?: string; jobDescription: string }
): Promise<ResumeJobMatchResult> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Compare this student's resume against a specific target job description.
Target Role: ${input.targetRole}
Company: ${input.companyName || 'Target Employer'}
Job Description:
${input.jobDescription.slice(0, 4000)}

Resume / Profile Evidence:
${(resumeText || summarizeTwinContext(twin)).slice(0, 5000)}

Return matchScore (0-100), matchedKeywords, missingKeywords, and 3-4 truthful tailoringSuggestions.`,
        config: {
          systemInstruction:
            'You are Skillora Resume-to-Job Matcher. Highlight real keyword overlap and missing terms honestly without suggesting fabricated experience.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchScore: { type: Type.INTEGER },
              matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              tailoringSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['matchScore', 'matchedKeywords', 'missingKeywords', 'tailoringSuggestions'],
          },
        },
      });

      const parsed = parseJsonSafe<
        Omit<ResumeJobMatchResult, 'targetRole' | 'companyName' | 'analyzedAt'>
      >(response.text, 'Job-specific resume matcher returned an empty response.');

      return {
        targetRole: input.targetRole,
        companyName: input.companyName,
        matchScore: Math.max(0, Math.min(100, parsed.matchScore)),
        matchedKeywords: parsed.matchedKeywords ?? [],
        missingKeywords: parsed.missingKeywords ?? [],
        tailoringSuggestions: parsed.tailoringSuggestions ?? [],
        analyzedAt: new Date().toISOString(),
      };
    },
    () => fallbackResumeJobMatch(twin, resumeText, input)
  );
}

// AGENT 7D: Honest Digital-Twin Resume Builder
export async function runResumeBuildAgent(
  twin: StudentTwin,
  targetRole: string
): Promise<GeneratedResumeDraft> {
  return runAiOrFallback(
    async (ai) => {
      const projectDetails = twin.projects.map(
        (p) =>
          `${p.title} (${p.level}, ${p.status}): ${p.description} | Tech: ${p.technologies.join(', ')}${p.submissionNotes ? ` | Notes: ${p.submissionNotes}` : ''}`
      );
      const certs = twin.officialCertifications.map(
        (c) => `${c.title} (${c.issuer}, ${c.issueDate})`
      );

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Build a clean, ATS-friendly student resume strictly from this student's verified Digital Twin records.
CRITICAL RULE: NEVER invent companies, internships, GPAs, degrees, or achievements that are not explicitly listed below.

Student Name: ${twin.name}
Email: ${twin.email}
Degree / Education: ${twin.degree || twin.education} (${twin.year})
Target Role: ${targetRole}
Skills: ${twin.skills.map((s) => `${s.name} (${s.source})`).join(', ') || 'None listed'}
Real Projects:
${projectDetails.join('\n') || 'None recorded yet — focus on academic coursework & target skills'}
Official Certifications: ${certs.join('; ') || 'None recorded'}
Existing Resume Extract (if any): ${twin.resumeProfile?.extractedExperience?.join(' | ') || 'None'}

Produce headline, summary (2-3 honest sentences), skillsSection (grouped/ordered strings), educationLine, projectBullets (array of {title, bullets} strictly from real projects), certificationsLine, and fullMarkdown (clean formatted resume ready to copy/edit/download).`,
        config: {
          systemInstruction:
            'You are Skillora Honest Resume Builder. Format crisp, recruiter-ready student resumes strictly from verified user data. Never fabricate work history or fake metrics.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              skillsSection: { type: Type.ARRAY, items: { type: Type.STRING } },
              educationLine: { type: Type.STRING },
              projectBullets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['title', 'bullets'],
                },
              },
              certificationsLine: { type: Type.STRING },
              fullMarkdown: { type: Type.STRING },
            },
            required: [
              'headline',
              'summary',
              'skillsSection',
              'educationLine',
              'projectBullets',
              'certificationsLine',
              'fullMarkdown',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<GeneratedResumeDraft, 'generatedAt'>>(
        response.text,
        'Resume builder returned an empty response.'
      );

      return {
        ...parsed,
        generatedAt: new Date().toISOString(),
      };
    },
    () => fallbackResumeBuild(twin, targetRole)
  );
}

// AGENT 7E: Personalized Cover Letter Generator
export async function runCoverLetterAgent(
  twin: StudentTwin,
  input: {
    company: string;
    targetRole: string;
    jobDescription: string;
    tone: CoverLetterRecord['tone'];
  }
): Promise<string> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Write a personalized, authentic ${input.tone} cover letter for ${twin.name} applying for ${input.targetRole} at ${input.company}.
Student Digital Twin (truthful source of skills, education & projects):
${summarizeTwinContext(twin)}
${twin.resumeProfile?.extractedExperience?.length ? `Verified Resume Highlights: ${twin.resumeProfile.extractedExperience.join('; ')}` : ''}

Target Job Description / Context:
${input.jobDescription || `Entry-level / intern ${input.targetRole} role at ${input.company}`}

Write 3-4 crisp paragraphs referencing ONLY the student's real degree, verified skills, and actual projects. Never invent prior employers or fake metrics. Return plain text in JSON { "content": "..." }.`,
        config: {
          systemInstruction:
            'You are Skillora Cover Letter Agent. Write genuine, role-tailored cover letters grounded strictly in the student Digital Twin.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              content: { type: Type.STRING },
            },
            required: ['content'],
          },
        },
      });

      const parsed = parseJsonSafe<{ content: string }>(
        response.text,
        'Cover letter generator returned an empty response.'
      );
      return parsed.content;
    },
    () => fallbackCoverLetter(twin, input)
  );
}

// AGENT 8A: Live Opportunity Discovery (Real Live Feeds + Gemini Skill Extraction + Curated Community Fallbacks)
export async function runLiveOpportunitySearchAgent(
  twin: StudentTwin,
  query: {
    role?: string;
    opportunityType?: OpportunityKind | 'All';
    location?: string;
    workMode?: string;
  }
): Promise<{ opportunities: OpportunityItem[]; sources: GroundedSourceLink[] }> {
  const ai = getOptionalAiClient();
  const targetRole = query.role?.trim() || twin.careerGoal;
  const targetLocation = query.location?.trim() || twin.preferredLocation || 'Remote';
  const targetWorkMode = query.workMode || twin.preferredWorkMode || 'Any';
  const requestedType = query.opportunityType || 'All';
  const targetType =
    requestedType !== 'All' ? requestedType : 'Internship and entry-level job';

  const normalizeType = (val: string): OpportunityItem['opportunityType'] => {
    const low = val.toLowerCase();
    if (low.includes('hackathon')) return 'Hackathon';
    if (low.includes('competition') || low.includes('ideathon')) return 'Competition';
    if (low.includes('scholarship') || low.includes('fellowship')) return 'Scholarship';
    if (low.includes('workshop') || low.includes('bootcamp')) return 'Workshop';
    if (low.includes('intern')) return 'Internship';
    if (low.includes('fresher')) return 'Fresher Job';
    return 'Entry-Level Job';
  };
  const normalizeMode = (val: string): OpportunityItem['workMode'] => {
    const low = val.toLowerCase();
    if (low.includes('remote')) return 'Remote';
    if (low.includes('site')) return 'On-site';
    return 'Hybrid';
  };
  const normalizeLevel = (val: string): OpportunityItem['experienceLevel'] => {
    const low = val.toLowerCase();
    if (low.includes('adv')) return 'Advanced';
    if (low.includes('inter')) return 'Intermediate';
    return 'Beginner';
  };

  if (
    requestedType === 'Hackathon' ||
    requestedType === 'Competition' ||
    requestedType === 'Scholarship' ||
    requestedType === 'Workshop'
  ) {
    const communityOpps = getCommunityOpportunitiesForRole(targetRole, requestedType);
    return {
      opportunities: communityOpps,
      sources: communityOpps
        .filter((o) => o.sourceUrl)
        .map((o) => ({ title: `${o.organization} — ${o.title}`, uri: o.sourceUrl! })),
    };
  }

  const jobBoardFilter: 'Internship' | 'Fresher Job' | 'Entry-Level Job' | 'All' =
    requestedType === 'Internship' ||
    requestedType === 'Fresher Job' ||
    requestedType === 'Entry-Level Job'
      ? requestedType
      : 'All';

  // Step 1: Fetch real live postings from active public job boards tailored to the chosen career
  let livePostings: Awaited<ReturnType<typeof fetchLivePostingsForCareer>> = [];
  try {
    livePostings = await fetchLivePostingsForCareer({
      role: targetRole,
      opportunityType: jobBoardFilter,
      location: targetLocation,
      workMode: targetWorkMode,
      studentSkills: twin.skills.map((s) => s.name),
      limit: 7,
    });
  } catch {
    livePostings = [];
  }

  if (livePostings.length > 0) {
    const payloadSummary = livePostings.map((p, idx) => ({
      index: idx,
      title: p.title,
      organization: p.organization,
      location: p.location,
      workMode: p.workMode,
      rawType: p.rawType,
      tags: p.tags,
      snippet: p.cleanSnippet,
    }));

    let enrichedList: Array<{
      index: number;
      opportunityType: string;
      experienceLevel: string;
      requiredSkills: string[];
      preferredSkills: string[];
      summary: string;
      eligibilityNote: string;
    }> = [];

    if (ai) {
      try {
        const enrichRes = await generateWithRetry(ai, {
          model: MODEL_NAME,
          contents: `Analyze these ${livePostings.length} REAL live job/internship postings found for a student pursuing "${targetRole}" (${twin.experienceLevel}).
Extract concise, accurate skills and eligibility strictly from each posting's title, tags, and snippet—never invent requirements or employers.
Postings JSON:
${JSON.stringify(payloadSummary)}`,
          config: {
            systemInstruction:
              'You are Skillora Agent 8: Live Opportunity Structurer. Extract requiredSkills (3-5), preferredSkills (2-3), opportunityType ("Internship" | "Fresher Job" | "Entry-Level Job"), experienceLevel ("Beginner" | "Intermediate" | "Advanced"), a crisp 2-sentence summary, and a 1-sentence eligibilityNote for each posting.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  opportunityType: { type: Type.STRING },
                  experienceLevel: { type: Type.STRING },
                  requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  preferredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  summary: { type: Type.STRING },
                  eligibilityNote: { type: Type.STRING },
                },
                required: [
                  'index',
                  'opportunityType',
                  'experienceLevel',
                  'requiredSkills',
                  'preferredSkills',
                  'summary',
                  'eligibilityNote',
                ],
              },
            },
          },
        });
        enrichedList = parseJsonSafe(enrichRes.text, '[]');
      } catch {
        enrichedList = [];
      }
    }

    const enrichedByIndex = new Map(enrichedList.map((e) => [e.index, e]));
    const liveOpportunities: OpportunityItem[] = livePostings.map((raw, idx) => {
      const fallback = buildFallbackOpportunityFromRaw(raw, targetRole);
      const aiItem = enrichedByIndex.get(idx);
      if (!aiItem) return fallback;
      return {
        ...fallback,
        opportunityType: normalizeType(aiItem.opportunityType || fallback.opportunityType),
        experienceLevel: normalizeLevel(aiItem.experienceLevel || fallback.experienceLevel),
        requiredSkills:
          aiItem.requiredSkills?.length > 0 ? aiItem.requiredSkills : fallback.requiredSkills,
        preferredSkills:
          aiItem.preferredSkills?.length > 0 ? aiItem.preferredSkills : fallback.preferredSkills,
        summary: aiItem.summary || fallback.summary,
        eligibilityNote: aiItem.eligibilityNote || fallback.eligibilityNote,
        sourceKind: 'live-board',
      };
    });

    const communityOpps =
      requestedType === 'All'
        ? getCommunityOpportunitiesForRole(targetRole, 'All')
        : liveOpportunities.filter((o) => o.opportunityType === requestedType).length < 2
          ? getCommunityOpportunitiesForRole(targetRole, requestedType)
          : [];

    const mergedOpps = [...liveOpportunities, ...communityOpps];
    const sources: GroundedSourceLink[] = [
      ...livePostings.map((raw) => ({
        title: `${raw.organization} — ${raw.title} (${raw.sourceBoard})`,
        uri: raw.sourceUrl,
      })),
      ...communityOpps
        .filter((c) => c.sourceUrl)
        .map((c) => ({ title: `${c.organization} — ${c.title}`, uri: c.sourceUrl! })),
    ];

    return {
      opportunities: mergedOpps,
      sources: Array.from(new Map(sources.map((s) => [s.uri, s])).values()).slice(0, 12),
    };
  }

  // Step 2: Google Search Grounding fallback when Gemini API key is configured
  if (ai) {
    const searchPrompt = `Use Google Search to find 5 real, currently open ${targetType} postings or active career page roles for "${targetRole}" in "${targetLocation}" (${targetWorkMode} work mode) suitable for a ${twin.experienceLevel} candidate with skills in ${twin.skills.map((s) => s.name).join(', ') || targetRole}.
Return ONLY the real opportunities found in Google Search results. Do not invent employers, salaries, or fake URLs. Include the direct sourceUrl if returned by search results, otherwise leave sourceUrl empty.`;

    try {
      const structuredRes: GenerateContentResponse = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: searchPrompt,
        config: {
          systemInstruction:
            'You are Skillora Agent 8: Live Opportunity Discovery Agent. Search the live web for real internship and entry-level job postings and extract structured fields strictly from search results.',
          tools: [{ googleSearch: {} }],
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                organization: { type: Type.STRING },
                opportunityType: { type: Type.STRING },
                category: { type: Type.STRING },
                location: { type: Type.STRING },
                workMode: { type: Type.STRING },
                experienceLevel: { type: Type.STRING },
                requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                preferredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                compensationOrRange: { type: Type.STRING },
                deadlineLabel: { type: Type.STRING },
                summary: { type: Type.STRING },
                eligibilityNote: { type: Type.STRING },
                sourceUrl: { type: Type.STRING },
              },
              required: [
                'title',
                'organization',
                'opportunityType',
                'category',
                'location',
                'workMode',
                'experienceLevel',
                'requiredSkills',
                'preferredSkills',
                'summary',
                'eligibilityNote',
              ],
            },
          },
        },
      });

      const rawChunks =
        structuredRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: GroundedSourceLink[] = rawChunks
        .map((ch) => ({
          title: ch.web?.title?.trim() || 'Verified Source',
          uri: ch.web?.uri?.trim() || '',
        }))
        .filter((s) => s.uri.startsWith('http'));

      const uniqueSources = Array.from(
        new Map(sources.map((s) => [s.uri, s])).values()
      ).slice(0, 10);

      const parsed = parseJsonSafe<
        Array<{
          title: string;
          organization: string;
          opportunityType: string;
          category: string;
          location: string;
          workMode: string;
          experienceLevel: string;
          requiredSkills: string[];
          preferredSkills: string[];
          compensationOrRange?: string;
          deadlineLabel?: string;
          summary: string;
          eligibilityNote: string;
          sourceUrl?: string;
        }>
      >(structuredRes.text, 'Could not structure live opportunity search results.');

      const allowedUris = new Set(uniqueSources.map((s) => s.uri));
      const opportunities: OpportunityItem[] = parsed.map((item, idx) => ({
        id: `opp-live-${Date.now()}-${idx}`,
        title: item.title,
        organization: item.organization,
        opportunityType: normalizeType(item.opportunityType),
        category: item.category || targetRole,
        location: item.location || targetLocation,
        workMode: normalizeMode(item.workMode),
        experienceLevel: normalizeLevel(item.experienceLevel),
        requiredSkills: item.requiredSkills ?? [],
        preferredSkills: item.preferredSkills ?? [],
        compensationOrRange: item.compensationOrRange || 'See official posting',
        deadlineLabel: item.deadlineLabel || 'Check posting URL',
        summary: item.summary,
        eligibilityNote: item.eligibilityNote,
        sourceUrl: item.sourceUrl && allowedUris.has(item.sourceUrl) ? item.sourceUrl : undefined,
        sourceBoard: 'Google Search',
        sourceKind: 'web-search',
        groundedFromSearch: true,
      }));

      const extraCommunity =
        requestedType === 'All'
          ? getCommunityOpportunitiesForRole(targetRole, 'All')
          : getCommunityOpportunitiesForRole(targetRole, requestedType);
      return {
        opportunities: [...opportunities, ...extraCommunity],
        sources: uniqueSources,
      };
    } catch {
      // Fall through cleanly to curated role-tailored opportunities below
    }
  }

  // Step 3: Resilient role-tailored curated feed across Entry-Level Jobs, Internships, Hackathons, Competitions, Scholarships & Workshops
  const fallbackOpportunities = getCommunityOpportunitiesForRole(targetRole, requestedType);
  return {
    opportunities: fallbackOpportunities,
    sources: fallbackOpportunities
      .filter((o) => o.sourceUrl)
      .map((o) => ({ title: `${o.organization} — ${o.title}`, uri: o.sourceUrl! }))
      .slice(0, 10),
  };
}

// AGENT 8B: Parse a User-Provided Job Description or Posting URL
export async function runParseCustomOpportunityAgent(
  input: { rawDescription: string; sourceUrl?: string }
): Promise<OpportunityItem> {
  return runAiOrFallback<OpportunityItem>(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Extract structured opportunity details from this real job/internship posting text provided by the student.
Source URL: ${input.sourceUrl || 'Not provided'}
Posting Text:
${input.rawDescription}`,
        config: {
          systemInstruction:
            'You are Skillora Agent 8: Opportunity Parser. Extract structured role fields faithfully from the user-provided job description without inventing missing facts.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              organization: { type: Type.STRING },
              opportunityType: { type: Type.STRING },
              category: { type: Type.STRING },
              location: { type: Type.STRING },
              workMode: { type: Type.STRING },
              experienceLevel: { type: Type.STRING },
              requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              preferredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              compensationOrRange: { type: Type.STRING },
              deadlineLabel: { type: Type.STRING },
              summary: { type: Type.STRING },
              eligibilityNote: { type: Type.STRING },
            },
            required: [
              'title',
              'organization',
              'opportunityType',
              'category',
              'location',
              'workMode',
              'experienceLevel',
              'requiredSkills',
              'summary',
              'eligibilityNote',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<{
        title: string;
        organization: string;
        opportunityType: string;
        category: string;
        location: string;
        workMode: string;
        experienceLevel: string;
        requiredSkills: string[];
        preferredSkills?: string[];
        compensationOrRange?: string;
        deadlineLabel?: string;
        summary: string;
        eligibilityNote: string;
      }>(response.text, 'Could not parse job description.');

      const lowType = parsed.opportunityType.toLowerCase();
      const normalizedType: OpportunityKind = lowType.includes('hackathon')
        ? 'Hackathon'
        : lowType.includes('competition')
          ? 'Competition'
          : lowType.includes('scholarship')
            ? 'Scholarship'
            : lowType.includes('workshop')
              ? 'Workshop'
              : lowType.includes('intern')
                ? 'Internship'
                : lowType.includes('fresher')
                  ? 'Fresher Job'
                  : 'Entry-Level Job';

      return {
        id: `opp-custom-${Date.now()}`,
        title: parsed.title,
        organization: parsed.organization,
        opportunityType: normalizedType,
        category: parsed.category,
        location: parsed.location,
        workMode: parsed.workMode.toLowerCase().includes('remote')
          ? 'Remote'
          : parsed.workMode.toLowerCase().includes('site')
            ? 'On-site'
            : 'Hybrid',
        experienceLevel: parsed.experienceLevel.toLowerCase().includes('adv')
          ? 'Advanced'
          : parsed.experienceLevel.toLowerCase().includes('inter')
            ? 'Intermediate'
            : 'Beginner',
        requiredSkills: parsed.requiredSkills ?? [],
        preferredSkills: parsed.preferredSkills ?? [],
        compensationOrRange: parsed.compensationOrRange || 'Per posting',
        deadlineLabel: parsed.deadlineLabel || 'Per posting',
        summary: parsed.summary,
        eligibilityNote: parsed.eligibilityNote,
        sourceUrl: input.sourceUrl?.trim() || undefined,
        sourceKind: 'user-added',
        isUserAdded: true,
      };
    },
    () => fallbackParseCustomOpportunity(input)
  );
}

// AGENT 8C: Opportunity Matching Agent
export async function runOpportunityMatchAgent(
  twin: StudentTwin,
  opportunity: OpportunityItem,
  options?: { includeCoverLetter?: boolean; resumeSnippet?: string }
): Promise<OpportunityMatchAnalysis> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Evaluate eligibility, skill match, and resume fit between this student and this opportunity.
Student Digital Twin:
${summarizeTwinContext(twin)}
${options?.resumeSnippet ? `\nAdditional Resume / Summary Input:\n${options.resumeSnippet}` : ''}

Opportunity:
Title: ${opportunity.title} (${opportunity.opportunityType})
Organization: ${opportunity.organization}
Level: ${opportunity.experienceLevel} | Mode: ${opportunity.workMode} | Location: ${opportunity.location}
Required Skills: ${opportunity.requiredSkills.join(', ')}
Preferred Skills: ${opportunity.preferredSkills.join(', ')}
Eligibility Criteria: ${opportunity.eligibilityNote}
Summary: ${opportunity.summary}

Provide:
- matchScore (0-100)
- eligible (boolean)
- eligibilityVerdict (1 concise sentence)
- matchingReasons (2-3 concrete points)
- matchedSkills and missingSkills
- resumeTips (3 actionable tailoring recommendations)
${options?.includeCoverLetter ? '- coverLetterDraft (a crisp 3-paragraph tailored cover letter referencing only verified student skills/projects)' : ''}`,
        config: {
          systemInstruction:
            'You are Skillora Agent 8: Opportunity Matching Agent. Provide honest eligibility checks and skill alignment based strictly on the Digital Twin. Never invent student experience.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchScore: { type: Type.INTEGER },
              eligible: { type: Type.BOOLEAN },
              eligibilityVerdict: { type: Type.STRING },
              matchingReasons: { type: Type.ARRAY, items: { type: Type.STRING } },
              matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              resumeTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              coverLetterDraft: { type: Type.STRING },
            },
            required: [
              'matchScore',
              'eligible',
              'eligibilityVerdict',
              'matchingReasons',
              'matchedSkills',
              'missingSkills',
              'resumeTips',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Omit<OpportunityMatchAnalysis, 'opportunityId' | 'analyzedAt'>>(
        response.text,
        'Opportunity Matching Agent returned an empty response.'
      );
      return {
        ...parsed,
        opportunityId: opportunity.id,
        analyzedAt: new Date().toISOString(),
      };
    },
    () => fallbackOpportunityMatch(twin, opportunity, options)
  );
}

// AGENT 9: Interview Preparation Agent (Question + Evaluation)
export async function runInterviewQuestionAgent(
  twin: StudentTwin,
  input: {
    targetRole: string;
    interviewType: InterviewRoundType;
    difficulty?: ExperienceLevel;
    focusTopic?: string;
    previousQuestions?: string[];
  }
): Promise<{ question: string; contextTip: string }> {
  return runAiOrFallback(
    async (ai) => {
      const diff = input.difficulty || twin.experienceLevel;
      const avoidList = [
        ...twin.interviewHistory.map((i) => i.question).slice(-4),
        ...(input.previousQuestions ?? []),
      ].filter(Boolean);

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Generate 1 realistic ${diff} ${input.interviewType} interview question for an entry-level / intern ${input.targetRole} candidate.
Student Context:
${summarizeTwinContext(twin)}
${input.focusTopic ? `Focus Topic: ${input.focusTopic}` : ''}
Round Type Guidance:
- Technical: practical coding/architecture/debugging/domain concept question at ${diff} difficulty.
- Behavioral: STAR-method situational teamwork, ownership, or ambiguity question.
- HR: motivation, role alignment, learning mindset, and career clarity question.

Avoid repeating previous questions: ${avoidList.join(' | ') || 'None'}.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 9: Interview Preparation Agent. Ask clear, realistic technical, HR, or behavioral interview questions calibrated to difficulty level.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              contextTip: { type: Type.STRING },
            },
            required: ['question', 'contextTip'],
          },
        },
      });

      return parseJsonSafe<{ question: string; contextTip: string }>(
        response.text,
        'Interview Preparation Agent returned an empty question.'
      );
    },
    () => fallbackInterviewQuestion(twin, input)
  );
}

export async function runInterviewEvaluateAgent(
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
): Promise<InterviewEvaluation> {
  return runAiOrFallback(
    async (ai) => {
      const diff = input.difficulty || twin.experienceLevel;
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Evaluate this student's ${diff} ${input.interviewType} mock interview answer for ${input.targetRole}.
Question: ${input.question}
Candidate Answer (written/transcribed text only): ${input.userAnswer}
Candidate Context: ${twin.experienceLevel} (${twin.degree})

IMPORTANT: Evaluate ONLY the content of the candidate's written/transcribed response—do NOT claim to measure vocal tone, eye contact, or body language.
Score from 0 to 100 across:
- accuracyScore (technical/factual soundness)
- relevanceScore (how directly the response answers the prompt)
- communicationScore (clarity, structure, e.g., STAR or logical flow)
- problemSolvingScore (reasoning depth, trade-off awareness, practical thinking)
- overallScore (holistic weighted score)

Provide strengths, concrete improvements, a concise suggested ideal answer (modelAnswerOutline), and a 3-item prepPlan.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 9: Interview Preparation Agent. Give structured, candid, text-based interview feedback across technical accuracy, relevance, communication quality, and problem solving.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              accuracyScore: { type: Type.INTEGER },
              relevanceScore: { type: Type.INTEGER },
              communicationScore: { type: Type.INTEGER },
              problemSolvingScore: { type: Type.INTEGER },
              overallScore: { type: Type.INTEGER },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              modelAnswerOutline: { type: Type.STRING },
              prepPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'accuracyScore',
              'relevanceScore',
              'communicationScore',
              'problemSolvingScore',
              'overallScore',
              'strengths',
              'improvements',
              'modelAnswerOutline',
              'prepPlan',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<{
        accuracyScore: number;
        relevanceScore: number;
        communicationScore: number;
        problemSolvingScore: number;
        overallScore: number;
        strengths: string[];
        improvements: string[];
        modelAnswerOutline: string;
        prepPlan: string[];
      }>(response.text, 'Interview evaluation returned an empty response.');

      return {
        id: `int-${Date.now()}`,
        sessionId: input.sessionId,
        questionNumber: input.questionNumber,
        question: input.question,
        interviewType: input.interviewType,
        difficulty: diff,
        targetRole: input.targetRole,
        userAnswer: input.userAnswer,
        accuracyScore: parsed.accuracyScore,
        relevanceScore: parsed.relevanceScore,
        communicationScore: parsed.communicationScore,
        problemSolvingScore: parsed.problemSolvingScore,
        clarityScore: parsed.communicationScore,
        confidenceScore: parsed.relevanceScore,
        overallScore: parsed.overallScore,
        voiceTranscriptUsed: input.voiceTranscriptUsed,
        strengths: parsed.strengths,
        improvements: parsed.improvements,
        modelAnswerOutline: parsed.modelAnswerOutline,
        prepPlan: parsed.prepPlan,
        evaluatedAt: new Date().toISOString(),
      };
    },
    () => fallbackInterviewEvaluate(twin, input)
  );
}

// Peer Team Formation Synthesizer (Coordinates Digital Twin with Real Registered Peers or Role Blueprints)
export async function runTeamFormationAgent(
  twin: StudentTwin,
  peers: PeerProfile[],
  projectTheme: string
): Promise<TeamFormationProposal> {
  return runAiOrFallback(
    async (ai) => {
      const peersText =
        peers.length > 0
          ? `Registered Collaborating Peers:\n${peers
              .map(
                (p) =>
                  `- ${p.name} (${p.careerGoal}, ${p.year}): Skills [${p.skills.join(', ')}] | Interests: [${p.interests.join(', ')}]`
              )
              .join('\n')}`
          : 'No other registered peers are currently online; design a 3-person complementary teammate role blueprint showing exact profiles & skills the student should recruit (e.g., Frontend Partner, MLOps Partner).';

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Form an optimal collaborative hackathon/project team around this student for the theme: "${projectTheme}".
Lead Student:
${summarizeTwinContext(twin)}

${peersText}

Provide a synergySummary and 3-4 roleAssignments (including the lead student "${twin.name}" and either matched registered peers or concrete complementary teammate role profiles to recruit), listing requiredSkills and specific contribution for each.`,
        config: {
          systemInstruction:
            'You are Skillora Peer Collaboration Coordinator. Match complementary engineering, AI, data, and design skills into cohesive project teams without fabricating fake people.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              synergySummary: { type: Type.STRING },
              roleAssignments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    memberName: { type: Type.STRING },
                    role: { type: Type.STRING },
                    requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    contribution: { type: Type.STRING },
                  },
                  required: ['memberName', 'role', 'requiredSkills', 'contribution'],
                },
              },
            },
            required: ['synergySummary', 'roleAssignments'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        synergySummary: string;
        roleAssignments: TeamFormationProposal['roleAssignments'];
      }>(response.text, 'Team formation coordinator returned an empty response.');

      return {
        id: `team-${Date.now()}`,
        projectTheme,
        synergySummary: parsed.synergySummary,
        roleAssignments: parsed.roleAssignments,
        createdAt: new Date().toISOString(),
      };
    },
    () => fallbackTeamFormation(twin, peers, projectTheme)
  );
}

// AGENT 10: Central Career Intelligence Agent (Mentor Chat + Decision Support + Next Best Action)
export async function runCentralMentorAgent(
  twin: StudentTwin,
  message: string
): Promise<{ reply: string; recommendedActions: string[]; nextBestAction?: NextBestAction }> {
  return runAiOrFallback(
    async (ai) => {
      const recentHistory = twin.mentorHistory
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'Student' : 'Mentor'}: ${m.content}`)
        .join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Current Student Digital Twin State:
${summarizeTwinContext(twin)}

Discovery Completed: ${twin.discoveryResult ? twin.discoveryResult.personalityArchetype : 'No'}
Skill Gap Report: ${twin.skillGapReport ? `${twin.skillGapReport.coveragePercent}% coverage for ${twin.skillGapReport.targetRole}` : 'Not run yet'}
Roadmap Progress: ${twin.roadmap ? `${twin.roadmap.milestones.flatMap((m) => m.tasks).filter((t) => t.completed).length} tasks completed` : 'No roadmap yet'}
Recent Journey Steps: ${twin.journeyLog.slice(-4).map((j) => `${j.dayLabel}: ${j.title}`).join(' -> ')}

Recent Conversation Memory:
${recentHistory}

Student's New Question:
${message}

Respond as the Central Career Intelligence Mentor referencing specific facts from their Digital Twin, give concrete actionable guidance, and suggest 2-3 clear next actions.`,
        config: {
          systemInstruction:
            'You are Skillora Agent 10: Central Career Intelligence Agent & Mentor. You have continuous memory of the student Digital Twin, readiness breakdown, assessments, projects, and applications. Be specific, candid, supportive, and grounded in actual student data.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedTargetPage: { type: Type.STRING },
              nextActionTitle: { type: Type.STRING },
              nextActionRationale: { type: Type.STRING },
            },
            required: ['reply', 'recommendedActions'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        reply: string;
        recommendedActions: string[];
        suggestedTargetPage?: string;
        nextActionTitle?: string;
        nextActionRationale?: string;
      }>(response.text, 'Central Career Mentor returned an empty response.');

      const validPages = new Set([
        'discovery',
        'simulator',
        'assessment',
        'roadmap',
        'project-lab',
        'passport',
        'portfolio',
        'resume',
        'opportunities',
        'applications',
        'interview',
        'journey',
        'peers',
        'alerts',
        'agents',
        'mentor',
      ]);

      let nextBestAction: NextBestAction | undefined;
      if (parsed.nextActionTitle && parsed.suggestedTargetPage && validPages.has(parsed.suggestedTargetPage)) {
        nextBestAction = {
          title: parsed.nextActionTitle,
          rationale: parsed.nextActionRationale ?? parsed.recommendedActions[0] ?? '',
          targetPage: parsed.suggestedTargetPage as NextBestAction['targetPage'],
          ctaLabel: 'Open Module',
          priority: 'Recommended',
          updatedAt: new Date().toISOString(),
        };
      }

      return {
        reply: parsed.reply,
        recommendedActions: parsed.recommendedActions,
        nextBestAction,
      };
    },
    () => fallbackCentralMentor(twin, message)
  );
}

export async function runDecisionSupportAgent(
  twin: StudentTwin,
  optionA: string,
  optionB: string,
  decisionContext: string
): Promise<{
  recommendation: string;
  comparison: Array<{ criterion: string; optionANote: string; optionBNote: string }>;
  tradeoffs: string[];
}> {
  return runAiOrFallback(
    async (ai) => {
      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: `Help this student compare two career/learning decisions objectively.
Student Context:
${summarizeTwinContext(twin)}

Option A: ${optionA}
Option B: ${optionB}
Student Context / Dilemma: ${decisionContext || 'Which option maximizes readiness and internship eligibility faster?'}`,
        config: {
          systemInstruction:
            'You are Skillora Agent 10 (Decision Support Mode). Compare options transparently with balanced tradeoffs grounded in the student Digital Twin.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendation: { type: Type.STRING },
              comparison: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    optionANote: { type: Type.STRING },
                    optionBNote: { type: Type.STRING },
                  },
                  required: ['criterion', 'optionANote', 'optionBNote'],
                },
              },
              tradeoffs: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['recommendation', 'comparison', 'tradeoffs'],
          },
        },
      });

      return parseJsonSafe(response.text, 'Decision Support Agent returned an empty response.');
    },
    () => fallbackDecisionSupport(twin, optionA, optionB, decisionContext)
  );
}
