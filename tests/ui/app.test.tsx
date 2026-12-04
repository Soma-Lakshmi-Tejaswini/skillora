// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createExamplePeers, createExampleStudentTwin } from '../../server/exampleStudent.ts';
import App from '../../src/App.tsx';
import { SkillProgressBars, WeeklyMonthlyProgressChart } from '../../src/components/Charts.tsx';

function mockApiFetch() {
  const exampleTwin = createExampleStudentTwin();
  const peers = createExamplePeers();

  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/api/system/status')) {
      return new Response(
        JSON.stringify({
          persistenceMode: 'local-persistent-store',
          supabaseConfigured: false,
          geminiConfigured: false,
          agents: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/api/auth/session')) {
      return new Response(
        JSON.stringify({
          authenticated: true,
          twin: exampleTwin,
          token: 'test-example-token',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/api/peers')) {
      return new Response(JSON.stringify({ peers }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ twin: exampleTwin }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Accessible Charts & Skillora Workspace UI', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    vi.stubGlobal('fetch', mockApiFetch());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders SkillProgressBars and WeeklyMonthlyProgressChart with ARIA accessibility attributes', () => {
    const exampleTwin = createExampleStudentTwin();
    render(
      <div>
        <SkillProgressBars skills={exampleTwin.skills} maxItems={3} />
        <WeeklyMonthlyProgressChart events={exampleTwin.journeyLog} timeframe="weekly" />
      </div>
    );

    const progressbars = screen.getAllByRole('progressbar');
    expect(progressbars.length).toBe(3);
    expect(progressbars[0]).toHaveAttribute('aria-valuemin', '0');
    expect(progressbars[0]).toHaveAttribute('aria-valuemax', '100');

    expect(
      screen.getByRole('img', { name: /weekly milestone activity chart/i })
    ).toBeInTheDocument();
  });

  it('boots directly into the Example Student workspace without requiring login and enforces accessible landmarks, modals, and new CareerOS sections', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Personalized Weekly Career Action Plan/i)).toBeInTheDocument();
    });

    // Skip link & main landmark
    expect(screen.getByText(/Skip to main content/i)).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('navigation', { name: /Workspace levels/i })).toBeInTheDocument();

    // Open share modal and verify dialog accessibility + Escape dismissal
    fireEvent.click(screen.getByRole('button', { name: /Share Link/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Navigate to Career Discovery and verify Class 10 & Intermediate Stream Explorer
    fireEvent.click(screen.getByRole('button', { name: /Career Discovery/i }));
    await waitFor(
      () => {
        expect(
          screen.getByText(/Class 10 & Intermediate Stream & Degree Guidance/i)
        ).toBeInTheDocument();
      },
      { timeout: 4000 }
    );

    // Navigate to Project Lab and verify GitHub README & Open-Source Contribution Finder
    fireEvent.click(screen.getByRole('button', { name: /Project Lab/i }));
    await waitFor(
      () => {
        expect(
          screen.getByText(/GitHub README Generator & Open-Source Contribution Finder/i)
        ).toBeInTheDocument();
      },
      { timeout: 4000 }
    );

    // Navigate to Resume & Cover Letter and verify LinkedIn Enhancer tab
    fireEvent.click(screen.getByRole('button', { name: /Resume & Cover Letter/i }));
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: /LinkedIn Enhancer/i })).toBeInTheDocument();
      },
      { timeout: 4000 }
    );
    fireEvent.click(screen.getByRole('button', { name: /LinkedIn Enhancer/i }));
    await waitFor(() => {
      expect(screen.getByText(/LinkedIn Profile Enhancement Engine/i)).toBeInTheDocument();
    });

    // Navigate to Opportunity Hub and verify Hackathons/Entry-Level Jobs/Scholarships/Competitions/Workshops counts & Company Insights exist
    fireEvent.click(screen.getByRole('button', { name: /Opportunity Hub/i }));
    await waitFor(
      () => {
        expect(screen.getAllByRole('option', { name: /Hackathon/i }).length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByRole('option', { name: /Scholarship/i }).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByRole('button', { name: /Entry-Level Jobs\s*\(3\)/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Hackathons\s*\(3\)/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Competitions\s*\(3\)/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Scholarships\s*\(3\)/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Workshops\s*\(3\)/i })).toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: /Refresh Company Insights/i })
        ).toBeInTheDocument();
        expect(screen.getByText(/Compensation Benchmark:/i)).toBeInTheDocument();
      },
      { timeout: 4000 }
    );

    // Filter by Hackathons and verify hackathon listings appear
    fireEvent.click(screen.getByRole('button', { name: /Hackathons\s*\(3\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Agentic RAG & Developer Tools Buildathon 2026/i)).toBeInTheDocument();
    });

    // Navigate to AI Career Mentor and verify Decision Support is immediately populated
    fireEvent.click(screen.getByRole('button', { name: /AI Career Mentor/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Decision Support/i })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /AI Career Mentor/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    fireEvent.click(screen.getByRole('button', { name: /Decision Support/i }));
    await waitFor(() => {
      expect(screen.getByText(/Alignment with Current Digital Twin Skills/i)).toBeInTheDocument();
    });
  }, 15000);

  it('renders accessible ErrorBoundary recovery UI and maintains labelled form controls', async () => {
    const { ErrorBoundary } = await import('../../src/components/ErrorBoundary.tsx');
    let shouldThrow = true;
    const Bomb = () => {
      if (shouldThrow) throw new Error('Simulated widget failure');
      return <div>Recovered Workspace Widget</div>;
    };

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <ErrorBoundary>
          <Bomb />
        </ErrorBoundary>
      );
      expect(screen.getByRole('alert')).toHaveTextContent(/Unable to display this view/i);
      shouldThrow = false;
      fireEvent.click(screen.getByRole('button', { name: /Recover View/i }));
      await waitFor(() => {
        expect(screen.getByText(/Recovered Workspace Widget/i)).toBeInTheDocument();
      });
    } finally {
      consoleSpy.mockRestore();
    }
  });
});


