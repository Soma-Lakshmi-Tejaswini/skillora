import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  generateCompanyInsights,
  generateLinkedInEnhancement,
  generateProjectReadmeAndOpenSource,
  generateStreamExplorer,
  generateWeeklyCareerPlan,
} from '../../server/careerOsExtras.ts';
import {
  computeDeterministicNextAction,
  computeReadiness,
  LocalStore,
} from '../../server/store.ts';

const tempFiles: string[] = [];

function makeTempDbPath(): string {
  const file = path.join(os.tmpdir(), `skillora-unit-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  tempFiles.push(file);
  return file;
}

afterEach(() => {
  while (tempFiles.length > 0) {
    const file = tempFiles.pop();
    if (file && fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
    }
  }
});

describe('LocalStore & Readiness Engine', () => {
  it('provides an onboarded Example Student twin with peers and sample career tracks', () => {
    const localStore = new LocalStore(makeTempDbPath());
    const example = localStore.getExampleTwin();

    expect(example.id).toBe('student-example-demo');
    expect(example.onboarded).toBe(true);
    expect(example.careerGoal).toBe('AI Engineer');
    expect(example.opportunities.some((o) => o.opportunityType === 'Hackathon')).toBe(true);
    expect(example.weeklyActionPlan?.items.length).toBeGreaterThan(0);

    const peers = localStore.getCollaboratingPeers(example.id);
    expect(peers.length).toBeGreaterThanOrEqual(2);
  });

  it('registers, authenticates, rejects wrong passwords, and updates twin state', () => {
    const localStore = new LocalStore(makeTempDbPath());
    const { token, twin } = localStore.signup('Test Builder', 'builder@example.edu', 'securePass123');
    expect(token.length).toBeGreaterThan(20);
    expect(twin.email).toBe('builder@example.edu');

    expect(() => localStore.login('builder@example.edu', 'wrongPass')).toThrow(/Invalid email or password/i);

    const loggedIn = localStore.login('builder@example.edu', 'securePass123');
    expect(loggedIn.twin.id).toBe(twin.id);

    const updated = localStore.updateTwin(twin.id, (current) => {
      current.careerGoal = 'Data Scientist';
      current.onboarded = true;
      return current;
    });
    expect(updated.careerGoal).toBe('Data Scientist');
    expect(updated.readiness.overallScore).toBeGreaterThanOrEqual(0);
    expect(updated.readiness.overallScore).toBeLessThanOrEqual(100);
  });

  it('sends team collaboration invitations between peers', () => {
    const localStore = new LocalStore(makeTempDbPath());
    const example = localStore.getExampleTwin();
    const peers = localStore.getCollaboratingPeers(example.id);
    expect(peers.length).toBeGreaterThan(0);

    const updatedSender = localStore.sendTeamInvitation(example.id, {
      toUserId: peers[0].id,
      projectTheme: 'AI Accessibility Copilot',
      proposedRole: 'ML Engineer',
      message: 'Let us collaborate for the hackathon!',
    });

    expect(updatedSender.teamInvitations?.some((inv) => inv.toUserId === peers[0].id)).toBe(true);
  });

  it('computes bounded readiness scores and deterministic next actions', () => {
    const localStore = new LocalStore(makeTempDbPath());
    const example = localStore.getExampleTwin();
    const readiness = computeReadiness(example);
    expect(readiness.overallScore).toBeGreaterThan(0);
    expect(readiness.overallScore).toBeLessThanOrEqual(100);

    const nextAction = computeDeterministicNextAction(example);
    expect(nextAction.title.length).toBeGreaterThan(3);
    expect(nextAction.targetPage).toBeTruthy();
  });
});

describe('CareerOS Feature Generators (Deterministic Offline Guarantees)', () => {
  it('generates Class 10 & Intermediate stream/degree guidance, LinkedIn, README/OSS, company insights, and weekly plans', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const localStore = new LocalStore(makeTempDbPath());
      const example = localStore.getExampleTwin();

      const streamResult = await generateStreamExplorer(example, {
        educationStage: 'Class 10',
        favoriteSubjects: ['Mathematics', 'Coding & CS'],
        careerAspiration: 'AI Engineer',
      });
      expect(streamResult.educationStage).toBe('Class 10');
      expect(streamResult.recommendations.length).toBeGreaterThan(0);
      expect(streamResult.recommendations[0].targetDegrees.length).toBeGreaterThan(0);

      const linkedin = await generateLinkedInEnhancement(example, 'AI Engineer');
      expect(linkedin.headline).toContain('AI Engineer');
      expect(linkedin.featuredSkills.length).toBeGreaterThan(0);

      const docs = await generateProjectReadmeAndOpenSource(example, example.projects[0]);
      expect(docs.readmeMarkdown).toContain(example.projects[0].title);
      expect(docs.openSourceMatches.length).toBe(3);

      const insights = await generateCompanyInsights(example, 'Acme AI', 'AI Engineering Intern');
      expect(insights.companyOrSector).toBe('Acme AI');
      expect(insights.interviewFocus.length).toBeGreaterThan(0);

      const weekly = generateWeeklyCareerPlan(example);
      expect(weekly.items.length).toBeGreaterThanOrEqual(4);
      expect(weekly.items.every((item) => typeof item.completed === 'boolean')).toBe(true);
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });
});
