import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import type {
  ApplicationStatus,
  ChallengeItem,
  CoverLetterRecord,
  DiscoveryQaTurn,
  EducationStage,
  ExperienceLevel,
  InterviewRoundType,
  LabProject,
  OpportunityKind,
  SkillRecord,
  StudentTwin,
  WorkMode,
} from './src/types/skillora.ts';
import {
  AGENT_REGISTRY,
  runAdaptiveRoadmapScheduleAgent,
  runCentralMentorAgent,
  runChallengeEvaluationAgent,
  runChallengeGeneratorAgent,
  runCoverLetterAgent,
  runDecisionSupportAgent,
  runDiscoveryAgent,
  runInteractiveDiscoveryQuestionAgent,
  runInteractiveDiscoverySynthesisAgent,
  runInterviewEvaluateAgent,
  runInterviewQuestionAgent,
  runLearningStrategyAgent,
  runLiveOpportunitySearchAgent,
  runOpportunityMatchAgent,
  runParseCustomOpportunityAgent,
  runPortfolioAgent,
  runProjectEvaluationAgent,
  runProjectGuideHelperAgent,
  runProjectIdeaAgent,
  runProjectSuggestionsAgent,
  runResumeAnalyzeAgent,
  runResumeBuildAgent,
  runResumeJobMatchAgent,
  runRoadmapPracticeEvaluatorAgent,
  runRoadmapPracticeGeneratorAgent,
  runSimulationAgent,
  runSkillGapAgent,
  runTeamFormationAgent,
} from './server/agents.ts';
import {
  AlertPreferencesBodySchema,
  apiErrorHandler,
  CustomOpportunityBodySchema,
  DecisionSupportBodySchema,
  extractSessionToken,
  helmetSecurityMiddleware,
  isCookieMutationOriginValid,
  isValidShareSlug,
  ManualApplicationBodySchema,
  MentorMessageBodySchema,
  permissionsPolicyMiddleware,
  sanitizeHttpUrl,
  setSessionCookie,
} from './server/security.ts';
import { createCareerOsRouter } from './server/routes/careerOsRoutes.ts';
import { store } from './server/store.ts';

const SignupSchema = z.object({
  name: z.string().trim().min(1, 'Provide your full name.').max(120),
  email: z.string().trim().email('Provide a valid email address.').max(160),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

const LoginSchema = z.object({
  email: z.string().trim().email('Provide a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

interface AuthedRequest extends Request {
  student?: StudentTwin;
  authToken?: string;
}

function getProficiencyLabel(level: number): SkillRecord['proficiencyLabel'] {
  if (level >= 80) return 'Advanced';
  if (level >= 65) return 'Proficient';
  if (level >= 45) return 'Intermediate';
  return 'Foundational';
}

function markAgentRun(
  twin: StudentTwin,
  agentId: string,
  lastTask: string,
  lastResultSummary: string
): void {
  const target = twin.agentExecutionLogs?.find((a) => a.agentId === agentId);
  if (target) {
    target.status = 'Completed';
    target.runCount = (target.runCount ?? 0) + 1;
    target.lastTask = lastTask;
    target.lastResultSummary = lastResultSummary;
    target.lastRunAt = new Date().toISOString();
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!isCookieMutationOriginValid(req)) {
    res.status(403).json({ error: 'Cross-origin cookie request rejected.' });
    return;
  }
  const token = extractSessionToken(req);
  const sessionStudent = store.getSessionUser(token);
  if (sessionStudent) {
    req.student = sessionStudent;
    req.authToken = token;
    next();
    return;
  }
  const guest = store.getExampleSession();
  req.student = guest.twin;
  req.authToken = guest.token;
  next();
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'An unexpected server error occurred.';
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmetSecurityMiddleware);
  app.use(permissionsPolicyMiddleware);
  app.use(express.json({ limit: '2mb' }));

  const globalApiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });
  const strictApiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  });
  app.use('/api', globalApiLimiter);
  app.use('/api/auth', strictApiLimiter);
  app.use('/api/agents', strictApiLimiter);

  app.get('/api/system/status', (_req, res) => {
    const supabaseConfigured = Boolean(
      process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
    );
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const rawAppUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : '';
    res.json({
      persistenceMode: supabaseConfigured ? 'supabase-ready-with-local-fallback' : 'local-persistent-store',
      supabaseConfigured,
      geminiConfigured,
      appUrl: rawAppUrl,
      agents: AGENT_REGISTRY,
    });
  });

  // Public unauthenticated profile endpoint (open to anyone with the share link, no cookies required)
  app.get('/api/public/profile/:slug', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (!isValidShareSlug(req.params.slug)) {
      res.status(400).json({ error: 'Invalid public portfolio link format.' });
      return;
    }
    const profile = store.getPublicProfileBySlug(req.params.slug);
    if (!profile) {
      res.status(404).json({ error: 'Shared portfolio not found or public sharing is disabled.' });
      return;
    }
    res.json({ profile });
  });

  // Restore session or default to Example Student so all features work without logging in
  app.get('/api/auth/session', (req, res) => {
    const token = extractSessionToken(req);
    const student = store.getSessionUser(token);
    if (student && token) {
      res.json({ authenticated: true, twin: student, token });
      return;
    }
    const guest = store.getExampleSession();
    setSessionCookie(req, res, guest.token);
    res.json({ authenticated: true, twin: guest.twin, token: guest.token });
  });

  // Switch back to the Example Student session at any time
  app.post('/api/auth/guest', (req, res) => {
    const guest = store.getExampleSession();
    setSessionCookie(req, res, guest.token);
    res.json({ authenticated: true, twin: guest.twin, token: guest.token });
  });

  // Real Student Authentication Routes
  app.post('/api/auth/signup', (req, res) => {
    try {
      const parsed = SignupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            'Provide your name, a valid email address, and a password of at least 6 characters.',
        });
        return;
      }
      const result = store.signup(parsed.data.name, parsed.data.email, parsed.data.password);
      setSessionCookie(req, res, result.token);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Email and password are required.' });
        return;
      }
      const result = store.login(parsed.data.email, parsed.data.password);
      setSessionCookie(req, res, result.token);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const token = extractSessionToken(req);
    store.logout(token);
    const guest = store.getExampleSession();
    setSessionCookie(req, res, guest.token);
    res.json({ ok: true, twin: guest.twin, token: guest.token });
  });

  app.get('/api/twin', requireAuth, (req: AuthedRequest, res) => {
    res.json({ twin: req.student });
  });

  // Onboarding & Profile Updates
  app.put('/api/twin/profile', requireAuth, (req: AuthedRequest, res) => {
    try {
      const body = req.body as {
        name?: string;
        education?: string;
        educationStage?: EducationStage;
        degree?: string;
        year?: string;
        experienceLevel?: ExperienceLevel;
        careerGoal?: string;
        interests?: string[];
        preferredLocation?: string;
        preferredWorkMode?: WorkMode;
        weeklyStudyHours?: number;
        skillsList?: string[];
        skills?: string[];
        onboarded?: boolean;
        openToCollaborate?: boolean;
        contactShareConsent?: boolean;
      };

      const updated = store.updateTwin(req.student!.id, (twin) => {
        const next = { ...twin };
        if (body.name?.trim()) next.name = body.name.trim();
        if (body.education !== undefined) next.education = body.education.trim();
        if (body.educationStage) next.educationStage = body.educationStage;
        if (body.degree !== undefined) next.degree = body.degree.trim();
        if (body.year !== undefined) next.year = body.year.trim();
        if (body.experienceLevel) next.experienceLevel = body.experienceLevel;
        if (body.careerGoal?.trim()) next.careerGoal = body.careerGoal.trim();
        if (Array.isArray(body.interests)) next.interests = body.interests.filter(Boolean);
        if (body.preferredLocation !== undefined) next.preferredLocation = body.preferredLocation.trim();
        if (body.preferredWorkMode) next.preferredWorkMode = body.preferredWorkMode;
        if (typeof body.openToCollaborate === 'boolean') next.openToCollaborate = body.openToCollaborate;
        if (typeof body.contactShareConsent === 'boolean') next.contactShareConsent = body.contactShareConsent;
        if (typeof body.weeklyStudyHours === 'number' && body.weeklyStudyHours > 0) {
          next.weeklyStudyHours = Math.min(60, Math.max(2, body.weeklyStudyHours));
        }

        const incomingSkills = Array.isArray(body.skillsList)
          ? body.skillsList
          : Array.isArray(body.skills)
            ? body.skills.filter((s): s is string => typeof s === 'string')
            : undefined;

        if (incomingSkills) {
          const existingMap = new Map(next.skills.map((s) => [s.name.toLowerCase(), s]));
          const now = new Date().toISOString();
          const merged: SkillRecord[] = [];
          for (const rawName of incomingSkills) {
            const cleanName = rawName.trim();
            if (!cleanName) continue;
            const prev = existingMap.get(cleanName.toLowerCase());
            if (prev) {
              merged.push(prev);
            } else {
              merged.push({
                id: `sk-${crypto.randomUUID()}`,
                name: cleanName,
                category: 'Core',
                level: 48,
                proficiencyLabel: 'Intermediate',
                source: 'Self-Reported',
                verifiedCount: 0,
                lastUpdated: now,
              });
            }
          }
          next.skills = merged;
        }

        const wasOnboarded = next.onboarded;
        if (body.onboarded !== undefined) next.onboarded = body.onboarded;
        if (!wasOnboarded && next.onboarded) {
          store.appendJourneyEvent(next, {
            pillar: 'Profile',
            title: 'Completed Student Onboarding',
            description: `Configured ${next.degree || next.education} (${next.year}) targeting ${next.careerGoal}.`,
          });
        } else if (body.careerGoal && body.careerGoal !== twin.careerGoal) {
          store.appendJourneyEvent(next, {
            pillar: 'Profile',
            title: `Updated Career Goal to ${next.careerGoal}`,
            description: `Re-aligned Digital Twin target role and readiness tracking toward ${next.careerGoal}.`,
          });
        }
        return next;
      });

      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // Add official certification (distinct from AI-assessed skills)
  app.post('/api/twin/certifications', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { title, issuer, issueDate, credentialId } = req.body as {
        title?: string;
        issuer?: string;
        issueDate?: string;
        credentialId?: string;
      };
      if (!title?.trim() || !issuer?.trim()) {
        res.status(400).json({ error: 'Certification title and issuer are required.' });
        return;
      }
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.officialCertifications.push({
          id: `cert-${crypto.randomUUID()}`,
          title: title.trim(),
          issuer: issuer.trim(),
          issueDate: issueDate?.trim() || new Date().toISOString().slice(0, 7),
          credentialType: 'Official Certification',
          credentialId: credentialId?.trim() || undefined,
        });
        store.appendJourneyEvent(twin, {
          pillar: 'Profile',
          title: `Recorded Official Certification: ${title.trim()}`,
          description: `Added verified third-party credential from ${issuer.trim()} to Skill Passport.`,
        });
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 1: Career Discovery (Clear Role-Interest Assessment)
  app.post('/api/agents/discovery', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const {
        interestedRoles,
        roleMotivation,
        workStyle,
        problemPreference,
        teamPreference,
        favoriteTopics,
        resumeOrProjectNotes,
      } = req.body as {
        interestedRoles?: string[];
        roleMotivation?: string;
        workStyle?: string;
        problemPreference?: string;
        teamPreference?: string;
        favoriteTopics?: string;
        resumeOrProjectNotes?: string;
      };
      if (!workStyle || !problemPreference || !favoriteTopics) {
        res.status(400).json({ error: 'Please answer the discovery assessment fields before analyzing.' });
        return;
      }

      const result = await runDiscoveryAgent(req.student!, {
        interestedRoles: Array.isArray(interestedRoles) ? interestedRoles : [],
        roleMotivation,
        workStyle,
        problemPreference,
        teamPreference: teamPreference || 'Balanced collaborative & solo',
        favoriteTopics,
        resumeOrProjectNotes: resumeOrProjectNotes || '',
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.discoveryResult = result;
        markAgentRun(
          twin,
          'career-discovery',
          `Role-Interest Discovery (${Array.isArray(interestedRoles) && interestedRoles.length > 0 ? interestedRoles.join(', ') : 'General'})`,
          `Matched ${result.recommendations[0]?.role ?? twin.careerGoal} (${result.recommendations[0]?.matchScore ?? 0}% fit).`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Discovery',
          title: `Completed Role Discovery (${result.personalityArchetype})`,
          description: `Top recommended fit: ${result.recommendations[0]?.role ?? twin.careerGoal} (${result.recommendations[0]?.matchScore ?? 0}% match).`,
        });
        return twin;
      });

      res.json({ twin: updated, discovery: result });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 1B: Interactive "Stuck in?" Question Generator
  app.post('/api/agents/discovery/interactive-next', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { history } = req.body as { history?: DiscoveryQaTurn[] };
      const safeHistory = Array.isArray(history) ? history : [];
      const nextStep = await runInteractiveDiscoveryQuestionAgent(req.student!, safeHistory);
      res.json(nextStep);
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 1C: Interactive "Stuck in?" Career Path & Roadmap Synthesizer
  app.post('/api/agents/discovery/interactive-complete', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { history } = req.body as { history?: DiscoveryQaTurn[] };
      const safeHistory = Array.isArray(history) ? history : [];
      if (safeHistory.filter((t) => t.role === 'user').length === 0) {
        res.status(400).json({ error: 'Please answer at least one interactive question first.' });
        return;
      }
      const result = await runInteractiveDiscoverySynthesisAgent(req.student!, safeHistory);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.discoveryResult = result;
        markAgentRun(
          twin,
          'career-discovery',
          'Interactive Career Discovery (Stuck In?)',
          `Synthesized ${result.recommendations[0]?.role ?? twin.careerGoal} (${result.recommendations[0]?.matchScore ?? 0}% fit).`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Discovery',
          title: `Completed Interactive Discovery (${result.personalityArchetype})`,
          description: `AI guided discovery matched ${result.recommendations[0]?.role ?? twin.careerGoal} (${result.recommendations[0]?.matchScore ?? 0}% match) with starter roadmaps.`,
        });
        return twin;
      });
      res.json({ twin: updated, discovery: result });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 2: Career Future Simulator
  app.post('/api/agents/simulate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { careersToCompare, weeklyHours, whatIfFocus } = req.body as {
        careersToCompare?: string[];
        weeklyHours?: number;
        whatIfFocus?: string;
      };
      if (!Array.isArray(careersToCompare) || careersToCompare.length === 0) {
        res.status(400).json({ error: 'Select at least one career option to simulate.' });
        return;
      }

      const result = await runSimulationAgent(req.student!, {
        careersToCompare: careersToCompare.slice(0, 3),
        weeklyHours: Number(weeklyHours) || req.student!.weeklyStudyHours || 12,
        whatIfFocus: whatIfFocus || '',
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.simulationResult = result;
        markAgentRun(
          twin,
          'career-simulation',
          `Simulated ${careersToCompare.join(' vs ')}`,
          `Estimated readiness deltas across ${result.paths.length} pathways.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Simulation',
          title: `Simulated ${careersToCompare.join(' vs ')}`,
          description: `Explored What-If career pathways at ${result.weeklyHoursAssumed} hrs/week.`,
        });
        return twin;
      });

      res.json({ twin: updated, simulation: result });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 3: Skill Gap Predictor
  app.post('/api/agents/skill-gap', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const targetRole = (req.body?.targetRole as string | undefined)?.trim() || req.student!.careerGoal;
      const report = await runSkillGapAgent(req.student!, targetRole);

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.skillGapReport = report;
        markAgentRun(
          twin,
          'skill-gap',
          `Skill Gap Audit (${targetRole})`,
          `${report.coveragePercent}% coverage; ${report.missingSkills.length} missing, ${report.weakSkills.length} weak.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Assessment',
          title: `Completed Skill Gap Audit for ${targetRole}`,
          description: `Identified ${report.missingSkills.length} missing skills and ${report.weakSkills.length} weak areas (${report.coveragePercent}% coverage).`,
        });
        return twin;
      });

      res.json({ twin: updated, skillGapReport: report });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4: Learning Strategy Agent (Roadmap)
  app.post('/api/agents/roadmap', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const targetRole = (req.body?.targetRole as string | undefined)?.trim() || req.student!.careerGoal;
      const horizonDays = Number(req.body?.horizonDays) || 90;
      const weeklyHours = Number(req.body?.weeklyHours) || req.student!.weeklyStudyHours || 12;

      const roadmap = await runLearningStrategyAgent(req.student!, {
        targetRole,
        horizonDays,
        weeklyHours,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.roadmap = roadmap;
        twin.weeklyStudyHours = weeklyHours;
        markAgentRun(
          twin,
          'learning-strategy',
          `Generated ${horizonDays}-Day ${targetRole} Roadmap`,
          `Created ${roadmap.milestones.length} phases, ${roadmap.learningVideos?.length ?? 0} videos, and practice prompt.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Learning',
          title: `Generated ${horizonDays}-Day ${targetRole} Roadmap`,
          description: `Built ${roadmap.milestones.length} learning phases calibrated to ${weeklyHours} study hours/week.`,
        });
        return twin;
      });

      res.json({ twin: updated, roadmap });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/roadmap/toggle-task', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { taskId } = req.body as { taskId?: string };
      if (!taskId) {
        res.status(400).json({ error: 'taskId is required.' });
        return;
      }
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (!twin.roadmap) throw new Error('No active roadmap found.');
        let completedTaskTitle = '';
        let nowCompleted = false;
        for (const ms of twin.roadmap.milestones) {
          for (const task of ms.tasks) {
            if (task.id === taskId) {
              task.completed = !task.completed;
              completedTaskTitle = task.title;
              nowCompleted = task.completed;
            }
          }
        }
        if (nowCompleted && completedTaskTitle) {
          store.appendJourneyEvent(twin, {
            pillar: 'Learning',
            title: `Completed Study Task: ${completedTaskTitle}`,
            description: `Progressed along the ${twin.roadmap.targetRole} learning roadmap.`,
          });
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/roadmap/toggle-video', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { videoId } = req.body as { videoId?: string };
      if (!videoId) {
        res.status(400).json({ error: 'videoId is required.' });
        return;
      }
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (!twin.roadmap) throw new Error('No active roadmap found.');
        const videos = twin.roadmap.learningVideos ?? [];
        const video = videos.find((v) => v.id === videoId);
        if (!video) throw new Error('Learning video not found.');
        video.watched = !video.watched;
        if (video.watched) {
          store.appendJourneyEvent(twin, {
            pillar: 'Learning',
            title: `Watched Learning Video: ${video.title}`,
            description: `Completed ${video.topic} (${video.phaseTitle}) on ${video.channelOrPlatform}.`,
          });
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4B: Generate Roadmap Practice Session
  app.post('/api/agents/roadmap/practice', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const roadmap = req.student!.roadmap;
      if (!roadmap) {
        res.status(400).json({ error: 'Generate a learning roadmap first.' });
        return;
      }
      const firstPhase = roadmap.milestones[0];
      const phaseTitle =
        (req.body?.phaseTitle as string | undefined)?.trim() ||
        firstPhase?.title ||
        roadmap.targetRole;
      const skillFocus =
        (req.body?.skillFocus as string | undefined)?.trim() ||
        firstPhase?.targetSkills[0] ||
        roadmap.targetRole;

      const practiceSession = await runRoadmapPracticeGeneratorAgent(req.student!, {
        phaseTitle,
        skillFocus,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (twin.roadmap) {
          twin.roadmap.practiceSession = practiceSession;
        }
        return twin;
      });

      res.json({ twin: updated, practiceSession });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4C: Evaluate Roadmap Practice Session
  app.post('/api/agents/roadmap/practice-evaluate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { submittedAnswer } = req.body as { submittedAnswer?: string };
      const practice = req.student!.roadmap?.practiceSession;
      if (!practice) {
        res.status(400).json({ error: 'No active roadmap practice session found.' });
        return;
      }
      if (!submittedAnswer?.trim() || submittedAnswer.trim().length < 10) {
        res.status(400).json({ error: 'Enter a concise solution or explanation before submitting.' });
        return;
      }

      const result = await runRoadmapPracticeEvaluatorAgent(req.student!, practice, submittedAnswer);

      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (twin.roadmap?.practiceSession) {
          twin.roadmap.practiceSession.lastAnswer = submittedAnswer;
          twin.roadmap.practiceSession.lastScore = result.score;
          twin.roadmap.practiceSession.lastPassed = result.passed;
          twin.roadmap.practiceSession.lastFeedback = result.feedback;
          twin.roadmap.practiceSession.completed = result.passed || twin.roadmap.practiceSession.completed;
        }

        if (result.passed) {
          const now = new Date().toISOString();
          const skillName = practice.skillFocus;
          const existing = twin.skills.find(
            (s) => s.name.toLowerCase() === skillName.toLowerCase()
          );
          if (existing) {
            existing.level = Math.min(100, existing.level + 4);
            existing.proficiencyLabel = getProficiencyLabel(existing.level);
            existing.source = 'AI-Assessed';
            existing.verifiedCount += 1;
            existing.lastUpdated = now;
          }
          store.appendJourneyEvent(twin, {
            pillar: 'Learning',
            title: `Passed Practice Session: ${skillName} (${result.score}/100)`,
            description: `Completed hands-on practice for ${practice.phaseTitle}.`,
          });
        }
        return twin;
      });

      res.json({ twin: updated, result });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4F: Adaptive Roadmap Schedule Rebalancer
  app.post('/api/agents/roadmap/adapt', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const roadmap = req.student!.roadmap;
      if (!roadmap) {
        res.status(400).json({ error: 'Generate a learning roadmap first.' });
        return;
      }
      const missedSummary = (req.body?.missedSummary as string | undefined)?.trim();
      const adapted = await runAdaptiveRoadmapScheduleAgent(req.student!, roadmap, missedSummary);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (twin.roadmap) {
          twin.roadmap.weeklySchedule = adapted.weeklySchedule;
          twin.roadmap.adaptiveNote = adapted.adaptiveNote;
          twin.roadmap.recommendedNextTopics = adapted.recommendedNextTopics;
          twin.roadmap.lastAdaptedAt = new Date().toISOString();
          markAgentRun(
            twin,
            'learning-strategy',
            'Adapted Roadmap Schedule',
            adapted.adaptiveNote
          );
          store.appendJourneyEvent(twin, {
            pillar: 'Learning',
            title: 'Adapted Learning Schedule for Missed Tasks',
            description: adapted.adaptiveNote,
          });
        }
        return twin;
      });
      res.json({ twin: updated, adapted });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 5: Challenge Generator
  app.post('/api/agents/challenge/generate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { category, targetSkill, difficulty } = req.body as {
        category?: ChallengeItem['category'];
        targetSkill?: string;
        difficulty?: ExperienceLevel;
      };
      const challenge = await runChallengeGeneratorAgent(req.student!, {
        category: category || 'Coding',
        targetSkill: targetSkill?.trim() || req.student!.skills[0]?.name || 'Python',
        difficulty: difficulty || req.student!.experienceLevel,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.activeChallenge = challenge;
        markAgentRun(
          twin,
          'challenge-generator',
          `Generated ${challenge.difficulty} ${challenge.category} Challenge`,
          `Target skill: ${challenge.targetSkill}`
        );
        return twin;
      });
      res.json({ twin: updated, challenge });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 6A: Challenge Evaluator -> updates Digital Twin skills & Skill Passport
  app.post('/api/agents/challenge/evaluate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { submittedAnswer } = req.body as { submittedAnswer?: string };
      const challenge = req.student!.activeChallenge;
      if (!challenge) {
        res.status(400).json({ error: 'No active challenge found. Generate a challenge first.' });
        return;
      }
      if (!submittedAnswer?.trim() || submittedAnswer.trim().length < 10) {
        res.status(400).json({ error: 'Please enter a meaningful solution before submitting for evaluation.' });
        return;
      }

      const evaluation = await runChallengeEvaluationAgent(req.student!, challenge, submittedAnswer);

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.challengeHistory.unshift(evaluation);
        twin.activeChallenge = null;

        const now = new Date().toISOString();
        const existing = twin.skills.find(
          (s) => s.name.toLowerCase() === evaluation.targetSkill.toLowerCase()
        );
        if (existing) {
          existing.level = Math.min(100, existing.level + evaluation.skillDelta);
          existing.proficiencyLabel = getProficiencyLabel(existing.level);
          existing.source = 'AI-Assessed';
          existing.verifiedCount += 1;
          existing.lastUpdated = now;
        } else {
          const base = Math.max(40, Math.min(85, Math.round(evaluation.score * 0.8)));
          twin.skills.push({
            id: `sk-${crypto.randomUUID()}`,
            name: evaluation.targetSkill,
            category: evaluation.category,
            level: base,
            proficiencyLabel: getProficiencyLabel(base),
            source: 'AI-Assessed',
            verifiedCount: 1,
            lastUpdated: now,
          });
        }

        markAgentRun(
          twin,
          'skill-evaluation',
          `Evaluated Challenge: ${evaluation.challengeTitle}`,
          `Score ${evaluation.score}/100 (+${evaluation.skillDelta} pts on ${evaluation.targetSkill}).`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Assessment',
          title: `Completed ${evaluation.targetSkill} Challenge (${evaluation.score}/100)`,
          description: `${evaluation.passed ? 'Verified skill proficiency' : 'Practiced with feedback'} in ${evaluation.challengeTitle}; Skill Twin updated (+${evaluation.skillDelta} pts).`,
        });
        return twin;
      });

      res.json({ twin: updated, evaluation });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Project Lab: Generate Project Idea
  app.post('/api/agents/project/generate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { level, focusArea } = req.body as {
        level?: ExperienceLevel;
        focusArea?: string;
      };
      const project = await runProjectIdeaAgent(req.student!, {
        level: level || req.student!.experienceLevel,
        focusArea: focusArea || req.student!.careerGoal,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.projects.unshift(project);
        store.appendJourneyEvent(twin, {
          pillar: 'Project Lab',
          title: `Started Lab Project: ${project.title}`,
          description: `Generated ${project.level} project blueprint using ${project.technologies.slice(0, 3).join(', ')}.`,
        });
        return twin;
      });

      res.json({ twin: updated, project });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4D: Suggest Projects Based on User Interests
  app.post('/api/agents/project/suggestions', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const interestFocus = (req.body?.interestFocus as string | undefined)?.trim();
      const suggestions = await runProjectSuggestionsAgent(req.student!, interestFocus);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.projectSuggestions = suggestions;
        return twin;
      });
      res.json({ twin: updated, suggestions });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 4E: Interactive Help & Build Guide for Active Project
  app.post('/api/agents/project/guide', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { projectId, question } = req.body as { projectId?: string; question?: string };
      if (!projectId || !question?.trim()) {
        res.status(400).json({ error: 'projectId and question are required.' });
        return;
      }
      const project = req.student!.projects.find((p) => p.id === projectId);
      if (!project) {
        res.status(404).json({ error: 'Lab project not found.' });
        return;
      }
      const guideEntry = await runProjectGuideHelperAgent(req.student!, project, question.trim());
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const target = twin.projects.find((p) => p.id === projectId);
        if (target) {
          target.guideHistory = [guideEntry, ...(target.guideHistory ?? [])];
        }
        return twin;
      });
      res.json({ twin: updated, guideEntry });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/projects/:projectId/toggle-milestone', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { projectId } = req.params;
      const { milestoneId } = req.body as { milestoneId?: string };
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const proj = twin.projects.find((p) => p.id === projectId);
        if (!proj) throw new Error('Project not found.');
        const ms = proj.milestones.find((m) => m.id === milestoneId);
        if (!ms) throw new Error('Milestone not found.');
        ms.completed = !ms.completed;
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 6B: Project Lab Submission & Evaluation
  app.post('/api/agents/project/evaluate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { projectId, submissionNotes, submissionCodeOrRepo } = req.body as {
        projectId?: string;
        submissionNotes?: string;
        submissionCodeOrRepo?: string;
      };
      const project = req.student!.projects.find((p) => p.id === projectId);
      if (!project) {
        res.status(404).json({ error: 'Lab project not found.' });
        return;
      }
      if (!submissionNotes?.trim() || submissionNotes.trim().length < 15) {
        res.status(400).json({
          error: 'Describe what you built, implemented architecture, or results before submitting.',
        });
        return;
      }

      const feedback = await runProjectEvaluationAgent(
        req.student!,
        project,
        submissionNotes,
        submissionCodeOrRepo || ''
      );

      const updated = store.updateTwin(req.student!.id, (twin) => {
        const target = twin.projects.find((p) => p.id === projectId)!;
        target.status = 'Evaluated';
        target.submissionNotes = submissionNotes;
        target.submissionCodeOrRepo = submissionCodeOrRepo || '';
        target.aiFeedback = feedback;
        target.addedToPortfolio = true;

        const now = new Date().toISOString();
        for (const skillName of feedback.skillsDemonstrated) {
          const existing = twin.skills.find(
            (s) => s.name.toLowerCase() === skillName.toLowerCase()
          );
          if (existing) {
            existing.level = Math.min(100, Math.max(existing.level, Math.round(feedback.score * 0.85)));
            existing.source = 'Project-Verified';
            existing.proficiencyLabel = getProficiencyLabel(existing.level);
            existing.verifiedCount += 1;
            existing.lastUpdated = now;
          } else {
            const level = Math.max(55, Math.min(88, Math.round(feedback.score * 0.82)));
            twin.skills.push({
              id: `sk-${crypto.randomUUID()}`,
              name: skillName,
              category: 'Project Proof',
              level,
              proficiencyLabel: getProficiencyLabel(level),
              source: 'Project-Verified',
              verifiedCount: 1,
              lastUpdated: now,
            });
          }
        }

        markAgentRun(
          twin,
          'skill-evaluation',
          `Evaluated Project: ${target.title}`,
          `Score ${feedback.score}/100; verified ${feedback.skillsDemonstrated.slice(0, 3).join(', ')}.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Project Lab',
          title: `Evaluated Project: ${target.title} (${feedback.score}/100)`,
          description: `Verified ${feedback.skillsDemonstrated.slice(0, 3).join(', ')} and auto-featured in AI Portfolio.`,
        });
        return twin;
      });

      res.json({ twin: updated, feedback });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Custom Manual Project CRUD (for Portfolio & Project Lab)
  app.post('/api/projects/custom', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { title, level, targetRole, description, objectives, technologies, milestones, addToPortfolio } =
        req.body as {
          title?: string;
          level?: ExperienceLevel;
          targetRole?: string;
          description?: string;
          objectives?: string[];
          technologies?: string[];
          milestones?: string[];
          addToPortfolio?: boolean;
        };
      if (!title?.trim() || !description?.trim()) {
        res.status(400).json({ error: 'Project title and description are required.' });
        return;
      }
      const cleanTech = Array.isArray(technologies) ? technologies.map((t) => t.trim()).filter(Boolean) : [];
      const cleanObj = Array.isArray(objectives) ? objectives.map((o) => o.trim()).filter(Boolean) : [];
      const cleanMs =
        Array.isArray(milestones) && milestones.filter((m) => m.trim()).length > 0
          ? milestones
              .map((m) => m.trim())
              .filter(Boolean)
              .map((mTitle, idx) => ({
                id: `pm-${Date.now()}-${idx + 1}`,
                title: mTitle,
                guidance: 'Custom student milestone',
                completed: false,
              }))
          : [
              { id: `pm-${Date.now()}-1`, title: 'Design architecture & setup', guidance: 'Initialize repository and requirements', completed: false },
              { id: `pm-${Date.now()}-2`, title: 'Core implementation', guidance: 'Build main modules and tests', completed: false },
              { id: `pm-${Date.now()}-3`, title: 'Documentation & review', guidance: 'Prepare README and submit for evaluation', completed: false },
            ];

      const newProj: LabProject = {
        id: `proj-custom-${Date.now()}`,
        title: title.trim(),
        level: level || req.student!.experienceLevel,
        targetRole: targetRole?.trim() || req.student!.careerGoal,
        description: description.trim(),
        objectives: cleanObj,
        technologies: cleanTech.length > 0 ? cleanTech : ['Git'],
        milestones: cleanMs,
        status: 'In Progress',
        guideHistory: [],
        addedToPortfolio: Boolean(addToPortfolio ?? true),
        isCustom: true,
        createdAt: new Date().toISOString(),
      };

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.projects.unshift(newProj);
        store.appendJourneyEvent(twin, {
          pillar: 'Project Lab',
          title: `Added Custom Project: ${newProj.title}`,
          description: `Created ${newProj.level} custom project (${newProj.technologies.join(', ')}).`,
        });
        return twin;
      });
      res.json({ twin: updated, project: newProj });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.patch('/api/projects/:projectId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { projectId } = req.params;
      const { title, description, technologies, objectives, level, status, addedToPortfolio } =
        req.body as {
          title?: string;
          description?: string;
          technologies?: string[];
          objectives?: string[];
          level?: ExperienceLevel;
          status?: LabProject['status'];
          addedToPortfolio?: boolean;
        };
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const proj = twin.projects.find((p) => p.id === projectId);
        if (!proj) throw new Error('Project not found.');
        if (title?.trim()) proj.title = title.trim();
        if (description?.trim()) proj.description = description.trim();
        if (Array.isArray(technologies)) proj.technologies = technologies.map((t) => t.trim()).filter(Boolean);
        if (Array.isArray(objectives)) proj.objectives = objectives.map((o) => o.trim()).filter(Boolean);
        if (level) proj.level = level;
        if (status) proj.status = status;
        if (typeof addedToPortfolio === 'boolean') proj.addedToPortfolio = addedToPortfolio;
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.delete('/api/projects/:projectId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { projectId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const idx = twin.projects.findIndex((p) => p.id === projectId);
        if (idx === -1) throw new Error('Project not found.');
        twin.projects.splice(idx, 1);
        if (twin.portfolio) {
          twin.portfolio.featuredProjectIds = twin.portfolio.featuredProjectIds.filter(
            (id) => id !== projectId
          );
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/projects/:projectId/toggle-portfolio', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { projectId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const proj = twin.projects.find((p) => p.id === projectId);
        if (!proj) throw new Error('Project not found.');
        proj.addedToPortfolio = !proj.addedToPortfolio;
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 7: Portfolio Builder
  app.post('/api/agents/portfolio', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const portfolio = await runPortfolioAgent(req.student!);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.portfolio = portfolio;
        markAgentRun(
          twin,
          'portfolio-intelligence',
          'Generated AI Portfolio Profile',
          `Compiled ${portfolio.featuredProjectIds.length} featured projects.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Portfolio',
          title: 'Generated AI Portfolio Profile',
          description: `Compiled ${portfolio.featuredProjectIds.length} projects and Skill Passport proof into a public-ready portfolio.`,
        });
        return twin;
      });
      res.json({ twin: updated, portfolio });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 7B-7E: AI Resume Intelligence & Cover Letter Generator
  app.post('/api/resume/analyze', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { rawText, fileName } = req.body as { rawText?: string; fileName?: string };
      if (!rawText?.trim() || rawText.trim().length < 30) {
        res.status(400).json({ error: 'Upload a readable resume file or paste at least 30 characters of resume text.' });
        return;
      }
      const profile = await runResumeAnalyzeAgent(req.student!, rawText.trim(), fileName?.trim());
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.resumeProfile = profile;
        // Merge any extracted skills safely as Self-Reported if not already present (never overwrite AI-Assessed or Project-Verified)
        const now = new Date().toISOString();
        const existingLower = new Set(twin.skills.map((s) => s.name.toLowerCase()));
        for (const sk of profile.extractedSkills.slice(0, 10)) {
          if (!existingLower.has(sk.toLowerCase())) {
            twin.skills.push({
              id: `sk-${crypto.randomUUID()}`,
              name: sk,
              category: 'Resume Extracted',
              level: 50,
              proficiencyLabel: 'Intermediate',
              source: 'Self-Reported',
              verifiedCount: 0,
              lastUpdated: now,
            });
            existingLower.add(sk.toLowerCase());
          }
        }
        markAgentRun(
          twin,
          'portfolio-intelligence',
          'Analyzed Resume & ATS Compatibility',
          `ATS score ${profile.atsScore}/100; extracted ${profile.extractedSkills.length} skills.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Resume',
          title: `Analyzed Resume for ATS (${profile.atsScore}/100)`,
          description: `Extracted ${profile.extractedSkills.length} skills and identified ${profile.missingKeywords.length} missing target keywords.`,
        });
        return twin;
      });
      res.json({ twin: updated, resumeProfile: profile });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/resume/match', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { targetRole, companyName, jobDescription, resumeText } = req.body as {
        targetRole?: string;
        companyName?: string;
        jobDescription?: string;
        resumeText?: string;
      };
      if (!jobDescription?.trim() || jobDescription.trim().length < 20) {
        res.status(400).json({ error: 'Paste a job description (at least 20 characters) to run resume matching.' });
        return;
      }
      const effectiveResume = resumeText?.trim() || req.student!.resumeProfile?.rawText || '';
      const jobMatch = await runResumeJobMatchAgent(req.student!, effectiveResume, {
        targetRole: targetRole?.trim() || req.student!.careerGoal,
        companyName: companyName?.trim(),
        jobDescription: jobDescription.trim(),
      });
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (!twin.resumeProfile) {
          twin.resumeProfile = {
            rawText: effectiveResume,
            extractedSkills: twin.skills.map((s) => s.name),
            extractedExperience: [],
            atsScore: jobMatch.matchScore,
            missingKeywords: jobMatch.missingKeywords,
            suggestions: jobMatch.tailoringSuggestions,
            strengths: [],
            jobMatch,
            generatedDraft: null,
            updatedAt: new Date().toISOString(),
          };
        } else {
          twin.resumeProfile.jobMatch = jobMatch;
          twin.resumeProfile.updatedAt = new Date().toISOString();
        }
        markAgentRun(
          twin,
          'portfolio-intelligence',
          `Job-Specific Resume Match (${jobMatch.targetRole})`,
          `Keyword match ${jobMatch.matchScore}/100.`
        );
        return twin;
      });
      res.json({ twin: updated, jobMatch });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/resume/generate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const targetRole = (req.body?.targetRole as string | undefined)?.trim() || req.student!.careerGoal;
      const draft = await runResumeBuildAgent(req.student!, targetRole);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (!twin.resumeProfile) {
          twin.resumeProfile = {
            rawText: draft.fullMarkdown,
            extractedSkills: twin.skills.map((s) => s.name),
            extractedExperience: twin.projects.map((p) => p.title),
            atsScore: 76,
            missingKeywords: [],
            suggestions: ['Review and customize wording before submitting to employers.'],
            strengths: ['Grounded directly in Digital Twin skills and verified projects'],
            jobMatch: null,
            generatedDraft: draft,
            updatedAt: new Date().toISOString(),
          };
        } else {
          twin.resumeProfile.generatedDraft = draft;
          if (!twin.resumeProfile.rawText) twin.resumeProfile.rawText = draft.fullMarkdown;
          twin.resumeProfile.updatedAt = new Date().toISOString();
        }
        markAgentRun(
          twin,
          'portfolio-intelligence',
          `Generated Resume Draft (${targetRole})`,
          `Compiled ${draft.projectBullets.length} project sections from verified Digital Twin.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Resume',
          title: `Generated Tailored Resume for ${targetRole}`,
          description: 'Built an ATS-ready resume strictly from verified skills, projects, and credentials.',
        });
        return twin;
      });
      res.json({ twin: updated, draft });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.put('/api/resume/draft', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { fullMarkdown } = req.body as { fullMarkdown?: string };
      if (!fullMarkdown?.trim()) {
        res.status(400).json({ error: 'Resume text cannot be empty.' });
        return;
      }
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const now = new Date().toISOString();
        if (!twin.resumeProfile) {
          twin.resumeProfile = {
            rawText: fullMarkdown,
            extractedSkills: twin.skills.map((s) => s.name),
            extractedExperience: [],
            atsScore: 70,
            missingKeywords: [],
            suggestions: [],
            strengths: [],
            generatedDraft: {
              headline: `${twin.name} — ${twin.careerGoal}`,
              summary: '',
              skillsSection: twin.skills.map((s) => s.name),
              educationLine: `${twin.degree || twin.education} (${twin.year})`,
              projectBullets: [],
              certificationsLine: '',
              fullMarkdown,
              generatedAt: now,
            },
            updatedAt: now,
          };
        } else {
          twin.resumeProfile.rawText = fullMarkdown;
          if (twin.resumeProfile.generatedDraft) {
            twin.resumeProfile.generatedDraft.fullMarkdown = fullMarkdown;
          }
          twin.resumeProfile.updatedAt = now;
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/cover-letter/generate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { company, targetRole, jobDescription, tone } = req.body as {
        company?: string;
        targetRole?: string;
        jobDescription?: string;
        tone?: CoverLetterRecord['tone'];
      };
      if (!company?.trim() || !targetRole?.trim()) {
        res.status(400).json({ error: 'Company name and target role are required.' });
        return;
      }
      const cleanTone: CoverLetterRecord['tone'] =
        tone === 'Enthusiastic' || tone === 'Concise' ? tone : 'Professional';
      const content = await runCoverLetterAgent(req.student!, {
        company: company.trim(),
        targetRole: targetRole.trim(),
        jobDescription: jobDescription?.trim() || '',
        tone: cleanTone,
      });
      const now = new Date().toISOString();
      const letter: CoverLetterRecord = {
        id: `cl-${crypto.randomUUID()}`,
        company: company.trim(),
        targetRole: targetRole.trim(),
        jobDescriptionSnippet: (jobDescription?.trim() || '').slice(0, 240),
        content,
        tone: cleanTone,
        createdAt: now,
        updatedAt: now,
      };
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.coverLetters = [letter, ...(twin.coverLetters ?? [])];
        markAgentRun(
          twin,
          'portfolio-intelligence',
          `Drafted Cover Letter (${letter.company})`,
          `Generated ${cleanTone} cover letter for ${letter.targetRole}.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Resume',
          title: `Generated Cover Letter for ${letter.company}`,
          description: `Tailored ${letter.tone} cover letter for ${letter.targetRole}.`,
        });
        return twin;
      });
      res.json({ twin: updated, letter });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.patch('/api/cover-letter/:letterId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { letterId } = req.params;
      const { content } = req.body as { content?: string };
      if (!content?.trim()) {
        res.status(400).json({ error: 'Cover letter content cannot be empty.' });
        return;
      }
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const target = (twin.coverLetters ?? []).find((c) => c.id === letterId);
        if (!target) throw new Error('Cover letter not found.');
        target.content = content.trim();
        target.updatedAt = new Date().toISOString();
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.delete('/api/cover-letter/:letterId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { letterId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.coverLetters = (twin.coverLetters ?? []).filter((c) => c.id !== letterId);
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/portfolio/share', requireAuth, (req: AuthedRequest, res) => {
    try {
      const enabled =
        typeof req.body?.enabled === 'boolean' ? (req.body.enabled as boolean) : true;
      const updated = store.ensurePublicShare(req.student!.id, enabled);
      res.json({
        twin: updated,
        shareSlug: updated.shareSlug,
        isPubliclyShared: updated.isPubliclyShared,
        sharePath: `/?share=${encodeURIComponent(updated.shareSlug || '')}`,
      });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 8A: Live Google Search Grounded Opportunity Finder
  app.post('/api/agents/opportunities/search', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { role, opportunityType, location, workMode } = req.body as {
        role?: string;
        opportunityType?: OpportunityKind | 'All';
        location?: string;
        workMode?: string;
      };

      const { opportunities, sources } = await runLiveOpportunitySearchAgent(req.student!, {
        role,
        opportunityType,
        location,
        workMode,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        const searchedRole = role?.trim() || twin.careerGoal;
        const userCustom = twin.opportunities.filter((o) => o.isUserAdded);
        twin.opportunities = [...userCustom, ...opportunities];
        twin.opportunitySearchRole = searchedRole;
        twin.opportunitySearchSources = sources;
        markAgentRun(
          twin,
          'opportunity-matching',
          `Live Opportunity Search (${searchedRole})`,
          `Loaded ${opportunities.length} verified postings.`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Opportunities',
          title: `Loaded Live ${searchedRole} Opportunities (${opportunities.length} found)`,
          description: `Discovered live ${searchedRole} openings matching ${twin.experienceLevel} skills.`,
        });
        return twin;
      });

      res.json({ twin: updated, opportunities, sources });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Honest Sample Demonstration Mode (explicitly labeled non-live practice templates; zero fake companies/deadlines/links)
  app.post('/api/opportunities/sample-mode', requireAuth, (req: AuthedRequest, res) => {
    try {
      const role = (req.body?.role as string | undefined)?.trim() || req.student!.careerGoal;
      const templates = [
        {
          id: `opp-sample-${Date.now()}-1`,
          title: `${role} Summer Intern (Sample Practice Template)`,
          organization: 'Sample Tech Lab · Demonstration Mode',
          opportunityType: 'Internship' as const,
          category: role,
          location: req.student!.preferredLocation || 'Remote',
          workMode: 'Remote' as const,
          experienceLevel: 'Beginner' as const,
          requiredSkills: ['Python', 'Git', 'REST APIs'],
          preferredSkills: ['SQL', 'Docker'],
          compensationOrRange: 'Sample Demonstration Mode (No real offer)',
          deadlineLabel: 'Sample Template (Not a live deadline)',
          summary: `Practice template designed to let you test Skillora's eligibility check, skill matching, and application tracking workflow for a ${role} internship without inventing a real company.`,
          eligibilityNote: 'Sample Demonstration Mode — practice only. Use Live Search or Parse Posting for real jobs.',
          sourceBoard: 'Sample Mode',
          sourceKind: 'sample-demo' as const,
        },
        {
          id: `opp-sample-${Date.now()}-2`,
          title: `Junior ${role} · Fresher Track (Sample Practice Template)`,
          organization: 'Sample Engineering Team · Demonstration Mode',
          opportunityType: 'Fresher Job' as const,
          category: role,
          location: req.student!.preferredLocation || 'Hybrid',
          workMode: 'Hybrid' as const,
          experienceLevel: 'Intermediate' as const,
          requiredSkills: ['Python', 'SQL', 'Data Structures'],
          preferredSkills: ['Cloud Basics', 'Testing'],
          compensationOrRange: 'Sample Demonstration Mode (No real offer)',
          deadlineLabel: 'Sample Template (Not a live deadline)',
          summary: `Sample fresher-level role template for testing ATS keyword fit, cover letter generation, and interview prep around ${role} requirements.`,
          eligibilityNote: 'Sample Demonstration Mode — clearly separated from verified live board vacancies.',
          sourceBoard: 'Sample Mode',
          sourceKind: 'sample-demo' as const,
        },
      ];

      const updated = store.updateTwin(req.student!.id, (twin) => {
        const nonSample = twin.opportunities.filter((o) => o.sourceKind !== 'sample-demo');
        twin.opportunities = [...nonSample, ...templates];
        return twin;
      });
      res.json({ twin: updated, sampleCount: templates.length });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 8B: Parse Student-Provided Job Description
  app.post('/api/agents/opportunities/parse', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const parsedBody = CustomOpportunityBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Paste a valid opportunity description.' });
        return;
      }
      const { rawDescription, sourceUrl } = parsedBody.data;
      if (rawDescription.length < 20) {
        res.status(400).json({ error: 'Paste a job description (at least 20 characters) to analyze.' });
        return;
      }
      const safeUrl = sourceUrl ? sanitizeHttpUrl(sourceUrl) : undefined;
      if (sourceUrl && !safeUrl) {
        res.status(400).json({ error: 'Source URL must begin with http:// or https://.' });
        return;
      }

      const parsedOpp = await runParseCustomOpportunityAgent({
        rawDescription,
        sourceUrl: safeUrl,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.opportunities.unshift(parsedOpp);
        return twin;
      });

      res.json({ twin: updated, opportunity: parsedOpp });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 8C: Opportunity Eligibility + Resume Match + Cover Letter
  app.post('/api/agents/opportunity/match', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { opportunityId, includeCoverLetter, resumeSnippet } = req.body as {
        opportunityId?: string;
        includeCoverLetter?: boolean;
        resumeSnippet?: string;
      };
      const opp = req.student!.opportunities.find((o) => o.id === opportunityId);
      if (!opp) {
        res.status(404).json({ error: 'Opportunity not found in your discovered list.' });
        return;
      }

      const analysis = await runOpportunityMatchAgent(req.student!, opp, {
        includeCoverLetter: Boolean(includeCoverLetter),
        resumeSnippet: resumeSnippet || req.student!.resumeProfile?.rawText,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.opportunityAnalyses[opp.id] = analysis;
        markAgentRun(
          twin,
          'opportunity-matching',
          `Eligibility Check (${opp.title})`,
          `${analysis.matchScore}% match (${analysis.eligible ? 'Eligible' : 'Gaps identified'}).`
        );
        return twin;
      });

      res.json({ twin: updated, analysis });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Application Tracker: Save or Apply (only marks Applied when user explicitly confirms application)
  app.post('/api/applications', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { opportunityId, action, notes, deadlineDate } = req.body as {
        opportunityId?: string;
        action?: 'save' | 'apply';
        notes?: string;
        deadlineDate?: string;
      };
      const opp = req.student!.opportunities.find((o) => o.id === opportunityId);
      if (!opp) {
        res.status(404).json({ error: 'Opportunity not found.' });
        return;
      }
      const targetStatus: ApplicationStatus = action === 'apply' ? 'Applied' : 'Saved';
      const now = new Date().toISOString();

      const updated = store.updateTwin(req.student!.id, (twin) => {
        const existing = twin.applications.find((a) => a.opportunityId === opp.id);
        const matchScore = twin.opportunityAnalyses[opp.id]?.matchScore ?? 65;

        if (existing) {
          existing.status = targetStatus;
          existing.updatedAt = now;
          if (action === 'apply' && !existing.appliedAt) existing.appliedAt = now;
          if (notes !== undefined) existing.notes = notes;
          if (deadlineDate !== undefined) existing.deadlineDate = deadlineDate || undefined;
        } else {
          twin.applications.unshift({
            id: `app-${crypto.randomUUID()}`,
            opportunityId: opp.id,
            title: opp.title,
            organization: opp.organization,
            opportunityType: opp.opportunityType,
            status: targetStatus,
            matchScore,
            sourceUrl: opp.sourceUrl,
            updatedAt: now,
            appliedAt: action === 'apply' ? now : undefined,
            deadlineDate: deadlineDate?.trim() || undefined,
            notes: notes ?? '',
          });
        }

        store.appendJourneyEvent(twin, {
          pillar: 'Opportunities',
          title:
            action === 'apply'
              ? `Recorded Application: ${opp.title}`
              : `Saved Opportunity: ${opp.title}`,
          description: `${opp.organization} (${opp.opportunityType}, ${opp.workMode}) tracked in Application Hub.`,
        });
        return twin;
      });

      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/applications/manual', requireAuth, (req: AuthedRequest, res) => {
    try {
      const parsedBody = ManualApplicationBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: parsedBody.error.issues[0]?.message || 'Role title and company/organization name are required.' });
        return;
      }
      const { title, organization, opportunityType, status, sourceUrl, deadlineDate, interviewDate, notes } =
        parsedBody.data;
      if (!organization?.trim()) {
        res.status(400).json({ error: 'Role title and company/organization name are required.' });
        return;
      }
      const safeUrl = sourceUrl ? sanitizeHttpUrl(sourceUrl) : undefined;
      if (sourceUrl && !safeUrl) {
        res.status(400).json({ error: 'Source URL must begin with http:// or https://.' });
        return;
      }
      const now = new Date().toISOString();
      const targetStatus: ApplicationStatus = status || 'Saved';

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.applications.unshift({
          id: `app-${crypto.randomUUID()}`,
          opportunityId: `manual-${Date.now()}`,
          title,
          organization: organization.trim(),
          opportunityType: opportunityType || 'Internship',
          status: targetStatus,
          matchScore: 70,
          sourceUrl: safeUrl,
          updatedAt: now,
          appliedAt: targetStatus !== 'Saved' ? now : undefined,
          deadlineDate: deadlineDate || undefined,
          interviewDate: interviewDate || undefined,
          notes: notes || '',
        });
        store.appendJourneyEvent(twin, {
          pillar: 'Opportunities',
          title: `Tracked Application: ${title}`,
          description: `${organization.trim()} added to Application Tracker (${targetStatus}).`,
        });
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.patch('/api/applications/:appId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { appId } = req.params;
      const { status, notes, deadlineDate, interviewDate } = req.body as {
        status?: ApplicationStatus;
        notes?: string;
        deadlineDate?: string;
        interviewDate?: string;
      };
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const record = twin.applications.find((a) => a.id === appId);
        if (!record) throw new Error('Application record not found.');
        const prevStatus = record.status;
        if (status) {
          record.status = status;
          if (status === 'Applied' && !record.appliedAt) {
            record.appliedAt = new Date().toISOString();
          }
          if (status !== prevStatus) {
            store.appendJourneyEvent(twin, {
              pillar: 'Opportunities',
              title: `Application Moved to ${status}: ${record.title}`,
              description: `${record.organization} updated from ${prevStatus} to ${status}.`,
            });
          }
        }
        if (notes !== undefined) record.notes = notes;
        if (deadlineDate !== undefined) record.deadlineDate = deadlineDate || undefined;
        if (interviewDate !== undefined) record.interviewDate = interviewDate || undefined;
        record.updatedAt = new Date().toISOString();
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.delete('/api/applications/:appId', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { appId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.applications = twin.applications.filter((a) => a.id !== appId);
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 9: Mock Interview Question & Evaluation (Technical | HR | Behavioral + Difficulty)
  app.post('/api/agents/interview/question', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { targetRole, interviewType, difficulty, focusTopic, previousQuestions } = req.body as {
        targetRole?: string;
        interviewType?: InterviewRoundType;
        difficulty?: ExperienceLevel;
        focusTopic?: string;
        previousQuestions?: string[];
      };
      const result = await runInterviewQuestionAgent(req.student!, {
        targetRole: targetRole?.trim() || req.student!.careerGoal,
        interviewType: interviewType || 'Technical',
        difficulty: difficulty || req.student!.experienceLevel,
        focusTopic,
        previousQuestions,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/agents/interview/evaluate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const {
        targetRole,
        interviewType,
        difficulty,
        question,
        userAnswer,
        sessionId,
        questionNumber,
        voiceTranscriptUsed,
      } = req.body as {
        targetRole?: string;
        interviewType?: InterviewRoundType;
        difficulty?: ExperienceLevel;
        question?: string;
        userAnswer?: string;
        sessionId?: string;
        questionNumber?: number;
        voiceTranscriptUsed?: boolean;
      };
      if (!question?.trim() || !userAnswer?.trim() || userAnswer.trim().length < 10) {
        res.status(400).json({ error: 'Provide a full interview answer before submitting for evaluation.' });
        return;
      }

      const evaluation = await runInterviewEvaluateAgent(req.student!, {
        targetRole: targetRole?.trim() || req.student!.careerGoal,
        interviewType: interviewType || 'Technical',
        difficulty: difficulty || req.student!.experienceLevel,
        question: question.trim(),
        userAnswer: userAnswer.trim(),
        sessionId,
        questionNumber,
        voiceTranscriptUsed: Boolean(voiceTranscriptUsed),
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.interviewHistory.unshift(evaluation);
        markAgentRun(
          twin,
          'interview-preparation',
          `Evaluated ${evaluation.difficulty} ${evaluation.interviewType} Answer`,
          `Overall ${evaluation.overallScore}/100 (Accuracy ${evaluation.accuracyScore}, Communication ${evaluation.communicationScore ?? evaluation.clarityScore}).`
        );
        store.appendJourneyEvent(twin, {
          pillar: 'Interview',
          title: `Completed ${evaluation.interviewType} Mock Interview (${evaluation.overallScore}/100)`,
          description: `Evaluated accuracy (${evaluation.accuracyScore}), relevance (${evaluation.relevanceScore ?? evaluation.confidenceScore}), communication (${evaluation.communicationScore ?? evaluation.clarityScore}), and problem-solving (${evaluation.problemSolvingScore ?? evaluation.overallScore}).`,
        });
        return twin;
      });

      res.json({ twin: updated, evaluation });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Real Registered Peers, Team Invitations & AI Team Role Formation
  app.get('/api/peers', requireAuth, (req: AuthedRequest, res) => {
    const peers = store.getCollaboratingPeers(req.student!.id);
    res.json({ peers });
  });

  app.post('/api/peers/invitations', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { toUserId, projectTheme, proposedRole, message } = req.body as {
        toUserId?: string;
        projectTheme?: string;
        proposedRole?: string;
        message?: string;
      };
      if (!toUserId || !projectTheme?.trim() || !proposedRole?.trim()) {
        res.status(400).json({ error: 'Select a peer, project theme, and proposed role.' });
        return;
      }
      const updated = store.sendTeamInvitation(req.student!.id, {
        toUserId,
        projectTheme: projectTheme.trim(),
        proposedRole: proposedRole.trim(),
        message,
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/peers/invitations/:invitationId/respond', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { invitationId } = req.params;
      const { decision } = req.body as { decision?: 'Accepted' | 'Declined' };
      if (decision !== 'Accepted' && decision !== 'Declined') {
        res.status(400).json({ error: 'Decision must be Accepted or Declined.' });
        return;
      }
      const updated = store.respondToTeamInvitation(req.student!.id, invitationId, decision);
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/agents/peers/team', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { projectTheme } = req.body as { projectTheme?: string };
      if (!projectTheme?.trim()) {
        res.status(400).json({ error: 'Describe a hackathon or collaborative project theme first.' });
        return;
      }

      const peers = store.getCollaboratingPeers(req.student!.id);
      const proposal = await runTeamFormationAgent(
        req.student!,
        peers,
        projectTheme.trim()
      );

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.teamProposals.unshift(proposal);
        return twin;
      });

      res.json({ twin: updated, proposal });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Smart Alerts & Preferences
  app.post('/api/alerts/:alertId/read', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { alertId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const target = twin.notifications?.find((n) => n.id === alertId);
        if (target) target.read = true;
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/alerts/mark-all-read', requireAuth, (req: AuthedRequest, res) => {
    try {
      const updated = store.updateTwin(req.student!.id, (twin) => {
        for (const n of twin.notifications ?? []) {
          n.read = true;
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/alerts/:alertId/dismiss', requireAuth, (req: AuthedRequest, res) => {
    try {
      const { alertId } = req.params;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const target = twin.notifications?.find((n) => n.id === alertId);
        if (target) {
          target.dismissed = true;
          target.read = true;
        }
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  app.put('/api/alerts/preferences', requireAuth, (req: AuthedRequest, res) => {
    try {
      const parsedPrefs = AlertPreferencesBodySchema.safeParse(req.body);
      if (!parsedPrefs.success) {
        res.status(400).json({ error: 'Invalid alert preferences payload.' });
        return;
      }
      const prefs = parsedPrefs.data;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.alertPreferences = {
          opportunityMatches: prefs.opportunityMatches ?? twin.alertPreferences?.opportunityMatches ?? true,
          deadlinesAndInterviews: prefs.deadlinesAndInterviews ?? twin.alertPreferences?.deadlinesAndInterviews ?? true,
          learningReminders: prefs.learningReminders ?? twin.alertPreferences?.learningReminders ?? true,
          readinessAndSkills: prefs.readinessAndSkills ?? twin.alertPreferences?.readinessAndSkills ?? true,
        };
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // AGENT 10: Central Career Intelligence Mentor Chat + Decision Support
  app.post('/api/agents/mentor', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const parsedMsg = MentorMessageBodySchema.safeParse(req.body);
      if (!parsedMsg.success) {
        res.status(400).json({ error: parsedMsg.error.issues[0]?.message || 'Please enter a message for your Career Mentor.' });
        return;
      }
      const { message } = parsedMsg.data;

      const result = await runCentralMentorAgent(req.student!, message);
      const now = new Date().toISOString();

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.mentorHistory.push({
          id: `m-${crypto.randomUUID()}`,
          role: 'user',
          content: message,
          timestamp: now,
        });
        twin.mentorHistory.push({
          id: `m-${crypto.randomUUID()}`,
          role: 'assistant',
          content: result.reply,
          recommendedActions: result.recommendedActions,
          timestamp: new Date().toISOString(),
        });
        if (result.nextBestAction) {
          twin.nextBestAction = result.nextBestAction;
        }
        markAgentRun(
          twin,
          'central-career-intelligence',
          `Mentor Guidance: "${message.slice(0, 40)}"`,
          result.recommendedActions[0] || 'Synthesized Digital Twin career advice.'
        );
        return twin;
      });

      res.json({ twin: updated, reply: result.reply, recommendedActions: result.recommendedActions });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/agents/decision-support', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const parsedDecision = DecisionSupportBodySchema.safeParse(req.body);
      if (!parsedDecision.success) {
        res.status(400).json({ error: parsedDecision.error.issues[0]?.message || 'Provide both Option A and Option B to compare.' });
        return;
      }
      const { optionA, optionB, decisionContext } = parsedDecision.data;
      const analysis = await runDecisionSupportAgent(
        req.student!,
        optionA,
        optionB,
        decisionContext || ''
      );
      const updated = store.updateTwin(req.student!.id, (twin) => {
        markAgentRun(
          twin,
          'central-career-intelligence',
          `Decision Support: ${optionA} vs ${optionB}`,
          analysis.recommendation.slice(0, 120)
        );
        return twin;
      });
      res.json({ twin: updated, analysis });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.use(createCareerOsRouter(requireAuth));
  app.use(apiErrorHandler);
  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '7d',
          immutable: true,
        })
      );
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Skillora full-stack server listening on port ${port}`);
  });
}

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer().catch((err) => {
    console.error('Failed to start Skillora server:', err);
    process.exit(1);
  });
}
