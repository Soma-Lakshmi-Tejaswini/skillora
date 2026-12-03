import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  Cpu,
  Trash2,
} from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type { AlertCategory, AlertPreferences, StudentTwin } from '../types/skillora';

export const AlertsPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();
  const [categoryFilter, setCategoryFilter] = useState<'All' | AlertCategory>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!twin) return null;

  const alerts = (twin.notifications ?? []).filter((a) => !a.dismissed);
  const filtered =
    categoryFilter === 'All'
      ? alerts
      : alerts.filter((a) => a.category === categoryFilter);
  const unreadCount = alerts.filter((a) => !a.read).length;

  const prefs: AlertPreferences = twin.alertPreferences ?? {
    opportunityMatches: true,
    deadlinesAndInterviews: true,
    learningReminders: true,
    readinessAndSkills: true,
  };

  const handleMarkRead = async (alertId: string) => {
    setError(null);
    try {
      setBusyId(alertId);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/alerts/${alertId}/read`, {
        method: 'POST',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update alert.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (alertId: string) => {
    setError(null);
    try {
      setBusyId(alertId);
      const res = await apiFetch<{ twin: StudentTwin }>(`/api/alerts/${alertId}/dismiss`, {
        method: 'POST',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss alert.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setError(null);
    try {
      setBusyId('all');
      const res = await apiFetch<{ twin: StudentTwin }>('/api/alerts/mark-all-read', {
        method: 'POST',
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark alerts as read.');
    } finally {
      setBusyId(null);
    }
  };

  const togglePreference = async (key: keyof AlertPreferences) => {
    setError(null);
    try {
      setSavingPrefs(true);
      const nextPrefs = { ...prefs, [key]: !prefs[key] };
      const res = await apiFetch<{ twin: StudentTwin }>('/api/alerts/preferences', {
        method: 'PUT',
        body: JSON.stringify(nextPrefs),
      });
      updateTwinState(res.twin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save alert preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            In-App Career &amp; Opportunity Notifications
          </p>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Bell className="w-5 h-5 text-cyan-400" />
            <span>Smart Opportunity Alerts</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Real-time in-app alerts generated directly from your saved applications, upcoming interview dates, high-fit opportunities, skill gaps, learning targets, and peer invitations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-slate-300 tabular-nums">
            {unreadCount} unread
          </span>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busyId === 'all'}
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                'All',
                'Opportunity Match',
                'Deadline Reminder',
                'Upcoming Interview',
                'Missing Qualification',
                'Learning Reminder',
                'Skill Improvement',
                'Team Collaboration',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  categoryFilter === cat
                    ? 'bg-indigo-600/20 border-indigo-400 text-indigo-200'
                    : 'bg-[#0E1525] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#0E1525] border border-dashed border-slate-800 text-center space-y-2">
              <Bell className="w-7 h-7 text-slate-500 mx-auto" />
              <div className="text-sm font-semibold text-slate-200">No Active Alerts</div>
              <p className="text-xs text-slate-400">
                Alerts update automatically when you discover roles, set application deadlines/interviews, or advance roadmaps and skills.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-5 rounded-xl border transition-colors space-y-2.5 ${
                    alert.read
                      ? 'bg-[#0E1525]/70 border-slate-800/80'
                      : 'bg-[#0E1525] border-indigo-500/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          alert.severity === 'High'
                            ? 'text-rose-300'
                            : alert.severity === 'Medium'
                              ? 'text-cyan-300'
                              : 'text-indigo-300'
                        }`}
                      >
                        {alert.category}
                      </span>
                      <span className="text-slate-500">· {alert.severity}</span>
                      {!alert.read && <span className="text-cyan-400 font-semibold">· Unread</span>}
                    </div>
                    <span className="font-mono text-slate-500">
                      {new Date(alert.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100">{alert.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{alert.message}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
                    {alert.targetPage ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (!alert.read) void handleMarkRead(alert.id);
                          setActivePage(alert.targetPage!);
                        }}
                        className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                      >
                        <span>{alert.actionLabel || 'Open'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2">
                      {!alert.read && (
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => handleMarkRead(alert.id)}
                          className="px-2.5 py-1 rounded-md border border-slate-700 hover:border-slate-500 text-[11px] text-slate-300"
                        >
                          Mark Read
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === alert.id}
                        onClick={() => handleDismiss(alert.id)}
                        className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-rose-500/40 text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Dismiss</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alert Preferences */}
        <div className="lg:col-span-4 p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">In-App Notification Preferences</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose which real-data triggers surface inside your Skillora workspace.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            {(
              [
                {
                  key: 'opportunityMatches',
                  label: 'Matched Opportunities & Missing Qualifications',
                },
                {
                  key: 'deadlinesAndInterviews',
                  label: 'Application Deadlines & Scheduled Interviews',
                },
                {
                  key: 'learningReminders',
                  label: 'Pending Roadmap Tasks & Study Pace Reminders',
                },
                {
                  key: 'readinessAndSkills',
                  label: 'Readiness Score Shifts & Skill Improvements',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-[#070B14] border border-slate-800 cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={savingPrefs}
                  checked={prefs[item.key]}
                  onChange={() => togglePreference(item.key)}
                  className="accent-indigo-500 mt-0.5"
                />
                <span className="text-slate-200">{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AgentCentrePage: React.FC = () => {
  const { twin } = useSkillora();

  if (!twin) return null;

  const logs = twin.agentExecutionLogs ?? [];
  const totalRuns = logs.reduce((sum, l) => sum + l.runCount, 0);

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-cyan-400">
            Multi-Agent Digital Twin Architecture
          </p>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <span>AI Agent Intelligence Centre (10 Agents)</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Live inspection of all 10 specialized Skillora AI agents, their assigned responsibilities, execution counts, and latest recorded Digital Twin outputs.
          </p>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-400">Total Recorded Executions</div>
          <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">{totalRuns}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {logs.map((agent) => (
          <div
            key={agent.agentId}
            className="p-5 rounded-xl bg-[#0E1525] border border-slate-800/90 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-cyan-400">{agent.pillar}</div>
                <h3 className="text-base font-bold text-slate-100 mt-0.5">
                  {agent.number}. {agent.name}
                </h3>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`text-xs font-semibold ${
                    agent.status === 'Completed' ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {agent.status}
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {agent.runCount} run(s)
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">{agent.responsibility}</p>

            <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2 text-slate-400">
                <span>Last Task: {agent.lastTask || 'Awaiting first run'}</span>
                {agent.lastRunAt && (
                  <span className="font-mono text-[11px] shrink-0">
                    {new Date(agent.lastRunAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              {agent.lastResultSummary && (
                <div className="text-slate-200">{agent.lastResultSummary}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
