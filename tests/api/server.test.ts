import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';

let app: ReturnType<typeof createApp>;

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  delete process.env.GEMINI_API_KEY;
  app = createApp();
});

describe('Skillora Express API & Security Hardening', () => {
  it('sets security headers, disables x-powered-by, and exposes /api/system/status', async () => {
    const res = await request(app).get('/api/system/status');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(Array.isArray(res.body.agents)).toBe(true);
    expect(res.body.agents.length).toBe(10);
  });

  it('auto-restores Example Student session without requiring login', async () => {
    const res = await request(app).get('/api/auth/session');
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(true);
    expect(res.body.twin.id).toBe('student-example-demo');
    expect(res.body.token).toBeTruthy();
  });

  it('validates /api/auth/signup inputs with Zod and creates new student accounts cleanly', async () => {
    const badRes = await request(app)
      .post('/api/auth/signup')
      .send({ name: '', email: 'not-an-email', password: '123' });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toBeTruthy();

    const uniqueEmail = `student-${Date.now()}@skillora.test`;
    const okRes = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Integration Tester', email: uniqueEmail, password: 'strongPassword1' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
    expect(okRes.body.twin.email).toBe(uniqueEmail);
  });

  it('runs CareerOS extra endpoints (stream explorer, LinkedIn, README/OSS, company insights, weekly plan, hackathon tracker)', async () => {
    const sessionRes = await request(app).get('/api/auth/session');
    const token = sessionRes.body.token as string;
    const projectId = sessionRes.body.twin.projects[0].id as string;

    const streamRes = await request(app)
      .post('/api/agents/stream-explore')
      .set('Authorization', `Bearer ${token}`)
      .send({
        educationStage: 'Intermediate (11th-12th)',
        favoriteSubjects: ['Mathematics', 'Coding & CS'],
        careerAspiration: 'AI Engineer',
      });
    expect(streamRes.status).toBe(200);
    expect(streamRes.body.streamExplorer.recommendations.length).toBeGreaterThan(0);

    const linkedinRes = await request(app)
      .post('/api/agents/linkedin-enhance')
      .set('Authorization', `Bearer ${token}`)
      .send({ targetRole: 'AI Engineer' });
    expect(linkedinRes.status).toBe(200);
    expect(linkedinRes.body.linkedinProfile.headline).toBeTruthy();

    const docsRes = await request(app)
      .post(`/api/projects/${projectId}/readme-opensource`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.docs.readmeMarkdown).toContain('## Overview');
    expect(docsRes.body.docs.openSourceMatches.length).toBeGreaterThan(0);

    const insightsRes = await request(app)
      .post('/api/agents/company-insights')
      .set('Authorization', `Bearer ${token}`)
      .send({
        opportunityId: 'opp-ex-1',
        companyOrSector: 'OpenAI Ecosystem Partner',
        roleTitle: 'AI Engineering Intern',
      });
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.insights.demandOutlook).toBeTruthy();

    const weeklyRes = await request(app)
      .post('/api/agents/weekly-plan')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(weeklyRes.status).toBe(200);
    const firstItemId = weeklyRes.body.weeklyActionPlan.items[0].id as string;

    const toggleRes = await request(app)
      .post('/api/weekly-plan/toggle-item')
      .set('Authorization', `Bearer ${token}`)
      .send({ itemId: firstItemId });
    expect(toggleRes.status).toBe(200);
    const toggledItem = toggleRes.body.twin.weeklyActionPlan.items.find(
      (i: { id: string; completed: boolean }) => i.id === firstItemId
    );
    expect(toggledItem.completed).toBe(true);

    const manualHackathonRes = await request(app)
      .post('/api/applications/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Global AI Buildathon 2026',
        organization: 'Devpost Community',
        opportunityType: 'Hackathon',
        status: 'Applied',
        notes: 'Submitted prototype link',
      });
    expect(manualHackathonRes.status).toBe(200);
    expect(
      manualHackathonRes.body.twin.applications.some(
        (a: { title: string; opportunityType: string }) =>
          a.title === 'Global AI Buildathon 2026' && a.opportunityType === 'Hackathon'
      )
    ).toBe(true);
  });

  it('serves the public unauthenticated portfolio profile by slug', async () => {
    const res = await request(app).get('/api/public/profile/aarav-mehta-demo');
    expect(res.status).toBe(200);
    expect(res.body.profile.name).toBe('Aarav Mehta');
  });

  it('populates Example Student with multiple examples across every opportunity category and zero blank sections', async () => {
    const sessionRes = await request(app).get('/api/auth/session');
    expect(sessionRes.status).toBe(200);
    const twin = sessionRes.body.twin;

    const categories = [
      'Internship',
      'Fresher Job',
      'Entry-Level Job',
      'Hackathon',
      'Competition',
      'Scholarship',
      'Workshop',
    ] as const;

    for (const cat of categories) {
      const count = twin.opportunities.filter(
        (o: { opportunityType: string }) => o.opportunityType === cat
      ).length;
      expect(count).toBeGreaterThanOrEqual(2);
    }

    expect(twin.streamExplorerResult?.recommendations?.length).toBeGreaterThan(0);
    expect(twin.activeChallenge?.id).toBeTruthy();
    expect(twin.projectSuggestions?.length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(twin.projectDocs || {}).length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(twin.companyInsights || {}).length).toBeGreaterThanOrEqual(2);
    expect(twin.linkedinProfile?.headline).toBeTruthy();
    expect(twin.weeklyActionPlan?.items?.length).toBeGreaterThanOrEqual(3);
    expect(twin.coverLetters?.length).toBeGreaterThanOrEqual(2);
    expect(
      twin.applications.some((a: { opportunityType: string }) => a.opportunityType === 'Hackathon')
    ).toBe(true);
  });

  it('executes core AI agent endpoints cleanly without GEMINI_API_KEY errors', async () => {
    delete process.env.GEMINI_API_KEY;
    const sessionRes = await request(app).get('/api/auth/session');
    const token = sessionRes.body.token as string;
    const headers = { Authorization: `Bearer ${token}` };

    const discoveryRes = await request(app)
      .post('/api/agents/discovery')
      .set(headers)
      .send({
        interestedRoles: ['AI Engineer', 'Data Scientist'],
        workStyle: 'Hands-on building & rapid prototyping',
        problemPreference: 'Designing intelligent AI/ML workflows',
        favoriteTopics: 'LLMs, FastAPI, Evaluation',
      });
    expect(discoveryRes.status).toBe(200);
    expect(discoveryRes.body.discovery.recommendations.length).toBeGreaterThan(0);

    const interactiveRes = await request(app)
      .post('/api/agents/discovery/interactive-next')
      .set(headers)
      .send({ history: [] });
    expect(interactiveRes.status).toBe(200);
    expect(interactiveRes.body.question).toBeTruthy();

    const simRes = await request(app)
      .post('/api/agents/simulate')
      .set(headers)
      .send({ careersToCompare: ['AI Engineer', 'Software Developer'], weeklyHours: 14 });
    expect(simRes.status).toBe(200);
    expect(simRes.body.simulation.paths.length).toBe(2);

    const gapRes = await request(app)
      .post('/api/agents/skill-gap')
      .set(headers)
      .send({ targetRole: 'AI Engineer' });
    expect(gapRes.status).toBe(200);
    expect(gapRes.body.skillGapReport.coveragePercent).toBeGreaterThan(0);

    const roadmapRes = await request(app)
      .post('/api/agents/roadmap')
      .set(headers)
      .send({ targetRole: 'AI Engineer', horizonDays: 90, weeklyHours: 14 });
    expect(roadmapRes.status).toBe(200);
    expect(roadmapRes.body.roadmap.milestones.length).toBeGreaterThanOrEqual(3);

    const challengeRes = await request(app)
      .post('/api/agents/challenge/generate')
      .set(headers)
      .send({ category: 'Coding', targetSkill: 'Python', difficulty: 'Intermediate' });
    expect(challengeRes.status).toBe(200);
    expect(challengeRes.body.challenge.prompt).toBeTruthy();

    const hackSearchRes = await request(app)
      .post('/api/agents/opportunities/search')
      .set(headers)
      .send({ role: 'AI Engineer', opportunityType: 'Hackathon' });
    expect(hackSearchRes.status).toBe(200);
    expect(hackSearchRes.body.opportunities.length).toBeGreaterThanOrEqual(3);

    const entrySearchRes = await request(app)
      .post('/api/agents/opportunities/search')
      .set(headers)
      .send({ role: 'AI Engineer', opportunityType: 'Entry-Level Job' });
    expect(entrySearchRes.status).toBe(200);
    expect(entrySearchRes.body.opportunities.length).toBeGreaterThanOrEqual(2);

    const interviewQRes = await request(app)
      .post('/api/agents/interview/question')
      .set(headers)
      .send({ targetRole: 'AI Engineer', interviewType: 'Technical', difficulty: 'Intermediate' });
    expect(interviewQRes.status).toBe(200);
    expect(interviewQRes.body.question).toBeTruthy();

    const mentorRes = await request(app)
      .post('/api/agents/mentor')
      .set(headers)
      .send({ message: 'What should I learn next?' });
    expect(mentorRes.status).toBe(200);
    expect(mentorRes.body.reply).toBeTruthy();

    const decisionRes = await request(app)
      .post('/api/agents/decision-support')
      .set(headers)
      .send({
        optionA: 'AI Engineer focus',
        optionB: 'Backend Engineer focus',
        decisionContext: 'Internship eligibility',
      });
    expect(decisionRes.status).toBe(200);
    expect(decisionRes.body.analysis.comparison.length).toBeGreaterThan(0);

    const coverRes = await request(app)
      .post('/api/cover-letter/generate')
      .set(headers)
      .send({
        company: 'NovaMind AI',
        targetRole: 'AI Engineer',
        tone: 'Professional',
      });
    expect(coverRes.status).toBe(200);
    expect(coverRes.body.letter.content).toBeTruthy();

    const interviewEvalRes = await request(app)
      .post('/api/agents/interview/evaluate')
      .set(headers)
      .send({
        targetRole: 'AI Engineer',
        interviewType: 'Technical',
        difficulty: 'Intermediate',
        question: 'How would you evaluate a RAG pipeline?',
        userAnswer:
          'First I measure retrieval recall@k, groundedness precision, and p95 latency using golden regression suites.',
      });
    expect(interviewEvalRes.status).toBe(200);
    expect(interviewEvalRes.body.evaluation.overallScore).toBeGreaterThan(0);
  });

  it('rejects malformed JSON, invalid share slugs, unsafe URLs, and cross-origin cookie mutations', async () => {
    const sessionRes = await request(app).get('/api/auth/session');
    const token = sessionRes.body.token as string;

    const badSlugRes = await request(app).get('/api/public/profile/bad%20slug!');
    expect(badSlugRes.status).toBe(400);

    const badJsonRes = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error).toMatch(/Invalid JSON/i);

    const xssOppRes = await request(app)
      .post('/api/agents/opportunities/parse')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rawDescription: 'AI Engineering Intern building Python and FastAPI services for LLM evaluation.',
        sourceUrl: 'javascript:alert(document.cookie)',
      });
    expect(xssOppRes.status).toBe(400);

    const xssManualRes = await request(app)
      .post('/api/applications/manual')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'AI Intern',
        organization: 'Safe Org',
        sourceUrl: 'data:text/html,<script>alert(1)</script>',
      });
    expect(xssManualRes.status).toBe(400);

    const csrfRes = await request(app)
      .post('/api/agents/mentor')
      .set('Host', 'app.skillora.dev')
      .set('Origin', 'https://evil-attacker.test')
      .send({ message: 'hi' });
    expect(csrfRes.status).toBe(403);
  });
});


