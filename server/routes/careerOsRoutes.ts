import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  generateCompanyInsights,
  generateLinkedInEnhancement,
  generateProjectReadmeAndOpenSource,
  generateStreamExplorer,
  generateWeeklyCareerPlan,
} from '../careerOsExtras.ts';
import { store } from '../store.ts';
import type { EducationStage, StudentTwin } from '../../src/types/skillora.ts';

export interface AuthedRouteRequest extends Request {
  student?: StudentTwin;
  authToken?: string;
}

const StreamExploreSchema = z.object({
  educationStage: z
    .enum(['Class 10', 'Intermediate (11th-12th)', 'Undergraduate', 'Graduate'])
    .default('Class 10'),
  favoriteSubjects: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
  careerAspiration: z.string().trim().max(120).optional().default(''),
});

const LinkedInSchema = z.object({
  targetRole: z.string().trim().max(120).optional(),
});

const CompanyInsightsSchema = z.object({
  opportunityId: z.string().trim().max(120).optional(),
  companyOrSector: z.string().trim().min(1).max(120),
  roleTitle: z.string().trim().min(1).max(120),
});

const ToggleWeeklySchema = z.object({
  itemId: z.string().trim().min(1).max(120),
});

export function createCareerOsRouter(
  requireAuth: (req: AuthedRouteRequest, res: Response, next: NextFunction) => void
): Router {
  const router = Router();

  router.post('/api/agents/stream-explore', requireAuth, async (req: AuthedRouteRequest, res: Response) => {
    const parsed = StreamExploreSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stream exploration input.' });
      return;
    }
    try {
      const result = await generateStreamExplorer(req.student!, {
        educationStage: parsed.data.educationStage as EducationStage,
        favoriteSubjects: parsed.data.favoriteSubjects,
        careerAspiration: parsed.data.careerAspiration,
      });

      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.educationStage = parsed.data.educationStage;
        twin.streamExplorerResult = result;
        store.appendJourneyEvent(twin, {
          pillar: 'Discovery',
          title: `Explored ${parsed.data.educationStage} Streams & Degrees`,
          description: `Top fit: ${result.recommendations[0]?.streamName ?? 'Interdisciplinary Computing'}.`,
        });
        return twin;
      });
      res.json({ twin: updated, streamExplorer: result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Stream exploration failed.' });
    }
  });

  router.post('/api/agents/linkedin-enhance', requireAuth, async (req: AuthedRouteRequest, res: Response) => {
    const parsed = LinkedInSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid LinkedIn enhancement request.' });
      return;
    }
    try {
      const linkedinProfile = await generateLinkedInEnhancement(req.student!, parsed.data.targetRole);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.linkedinProfile = linkedinProfile;
        store.appendJourneyEvent(twin, {
          pillar: 'Portfolio',
          title: 'Generated LinkedIn Profile Enhancement',
          description: `Created tailored headline, About summary, and skill ordering for ${parsed.data.targetRole || twin.careerGoal}.`,
        });
        return twin;
      });
      res.json({ twin: updated, linkedinProfile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'LinkedIn enhancement failed.' });
    }
  });

  router.post(
    '/api/projects/:projectId/readme-opensource',
    requireAuth,
    async (req: AuthedRouteRequest, res: Response) => {
      const project = req.student!.projects.find((p) => p.id === req.params.projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      try {
        const docs = await generateProjectReadmeAndOpenSource(req.student!, project);
        const updated = store.updateTwin(req.student!.id, (twin) => {
          if (!twin.projectDocs) twin.projectDocs = {};
          twin.projectDocs[project.id] = docs;
          return twin;
        });
        res.json({ twin: updated, docs });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not generate README & OSS matches.' });
      }
    }
  );

  router.post('/api/agents/company-insights', requireAuth, async (req: AuthedRouteRequest, res: Response) => {
    const parsed = CompanyInsightsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide company/sector and role title.' });
      return;
    }
    try {
      const report = await generateCompanyInsights(
        req.student!,
        parsed.data.companyOrSector,
        parsed.data.roleTitle
      );
      const key = parsed.data.opportunityId || `${parsed.data.companyOrSector}::${parsed.data.roleTitle}`;
      const updated = store.updateTwin(req.student!.id, (twin) => {
        if (!twin.companyInsights) twin.companyInsights = {};
        twin.companyInsights[key] = report;
        return twin;
      });
      res.json({ twin: updated, insights: report, insightKey: key });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Could not generate company insights.' });
    }
  });

  router.post('/api/agents/weekly-plan', requireAuth, (req: AuthedRouteRequest, res: Response) => {
    try {
      const plan = generateWeeklyCareerPlan(req.student!);
      const updated = store.updateTwin(req.student!.id, (twin) => {
        twin.weeklyActionPlan = plan;
        return twin;
      });
      res.json({ twin: updated, weeklyActionPlan: plan });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Could not generate weekly plan.' });
    }
  });

  router.post('/api/weekly-plan/toggle-item', requireAuth, (req: AuthedRouteRequest, res: Response) => {
    const parsed = ToggleWeeklySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'itemId is required.' });
      return;
    }
    try {
      const updated = store.updateTwin(req.student!.id, (twin) => {
        const items = twin.weeklyActionPlan?.items ?? [];
        const target = items.find((i) => i.id === parsed.data.itemId);
        if (!target) throw new Error('Weekly action item not found.');
        target.completed = !target.completed;
        return twin;
      });
      res.json({ twin: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update weekly plan.' });
    }
  });

  return router;
}
