import React from 'react';
import type { JourneyEvent, SimulationPath, SkillRecord } from '../types/skillora';

export const ReadinessRadialGauge: React.FC<{
  score: number;
  size?: number;
  label?: string;
}> = ({ score, size = 148, label = 'Career Readiness' }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${label}: ${clamped} out of 100`}>
          <defs>
            <linearGradient id="skilloraGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#skilloraGaugeGrad)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-3xl font-bold tracking-tight text-slate-100 tabular-nums">
            {clamped}
          </span>
          <span className="text-[11px] font-medium text-slate-400">out of 100</span>
        </div>
      </div>
      <span className="mt-2 text-xs font-medium text-slate-400">{label}</span>
    </div>
  );
};

export const SkillProgressBars: React.FC<{ skills: SkillRecord[]; maxItems?: number }> = ({
  skills,
  maxItems = 8,
}) => {
  const sorted = [...skills].sort((a, b) => b.level - a.level).slice(0, maxItems);

  if (sorted.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        No skills recorded yet. Add skills in Onboarding or verify skills in Level 3 Assessment.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {sorted.map((skill) => {
        const barColor =
          skill.source === 'Project-Verified'
            ? 'bg-cyan-400'
            : skill.source === 'AI-Assessed'
              ? 'bg-indigo-400'
              : 'bg-slate-400';

        return (
          <div key={skill.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-slate-200 truncate">{skill.name}</span>
                <span className="text-slate-400 whitespace-nowrap">· {skill.source}</span>
              </div>
              <span className="font-mono font-medium text-slate-300 tabular-nums shrink-0">
                {skill.level}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={Math.round(skill.level)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${skill.name} proficiency`}
              className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden"
            >
              <div
                className={`h-full rounded-full ${barColor}`}
                style={{
                  width: `${Math.max(4, Math.min(100, skill.level))}%`,
                  transition: 'width 400ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const JourneyLineChart: React.FC<{ events: JourneyEvent[] }> = ({ events }) => {
  if (events.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
        No career milestones logged yet.
      </div>
    );
  }

  const width = 640;
  const height = 180;
  const padX = 36;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = events.map((ev, idx) => {
    const x =
      events.length === 1 ? padX + plotW / 2 : padX + (idx / (events.length - 1)) * plotW;
    const y = padY + plotH - (Math.max(0, Math.min(100, ev.readinessSnapshot)) / 100) * plotH;
    return { x, y, ev };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${padY + plotH} L ${points.map((p) => `${p.x},${p.y}`).join(' L ')} L ${points[points.length - 1].x},${padY + plotH} Z`
      : '';

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 min-w-[420px]"
        role="img"
        aria-label="Career Readiness progression timeline"
      >
        <defs>
          <linearGradient id="journeyAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(99, 102, 241, 0.32)" />
            <stop offset="100%" stopColor="rgba(6, 182, 212, 0.02)" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(148, 163, 184, 0.1)"
                strokeDasharray="3 3"
              />
              <text
                x={6}
                y={y + 4}
                fill="#94A3B8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {tick}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#journeyAreaGrad)" />}
        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}
        {points.map((p) => (
          <g key={p.ev.id}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#0E1525" stroke="#6366F1" strokeWidth="2.5" />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {p.ev.dayLabel}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const SimulationComparisonChart: React.FC<{ paths: SimulationPath[] }> = ({ paths }) => {
  if (paths.length === 0) return null;
  const maxMonths = Math.max(...paths.map((p) => p.estimatedMonthsToReady), 12);

  return (
    <div className="space-y-4">
      {paths.map((path) => {
        const monthWidth = Math.round((path.estimatedMonthsToReady / maxMonths) * 100);
        return (
          <div key={path.careerTitle} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">{path.careerTitle}</span>
              <span className="font-mono text-slate-300 tabular-nums">
                ~{path.estimatedMonthsToReady} mos · +{path.readinessDelta} readiness pts
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-800/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                style={{ width: `${Math.max(12, monthWidth)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const WeeklyMonthlyProgressChart: React.FC<{
  events: JourneyEvent[];
  timeframe: 'weekly' | 'monthly';
}> = ({ events, timeframe }) => {
  const now = Date.now();
  const bucketCount = timeframe === 'weekly' ? 7 : 4;
  const bucketMs = timeframe === 'weekly' ? 86_400_000 : 7 * 86_400_000;

  const buckets = Array.from({ length: bucketCount }, (_, idx) => {
    const reverseIdx = bucketCount - 1 - idx;
    const end = now - reverseIdx * bucketMs;
    const start = end - bucketMs;
    const label =
      timeframe === 'weekly'
        ? new Date(end).toLocaleDateString(undefined, { weekday: 'short' })
        : `Wk ${idx + 1}`;
    const matched = events.filter((ev) => {
      const ts = new Date(ev.timestamp).getTime();
      return !Number.isNaN(ts) && ts > start && ts <= end;
    });
    return {
      label,
      count: matched.length,
      latestScore:
        matched.length > 0 ? matched[matched.length - 1].readinessSnapshot : undefined,
    };
  });

  const maxCount = Math.max(...buckets.map((b) => b.count), 1);

  return (
    <div
      className="space-y-3"
      role="img"
      aria-label={`${timeframe === 'weekly' ? 'Weekly' : 'Monthly'} milestone activity chart`}
    >
      <div
        className="grid gap-3 items-end h-36 pt-4"
        style={{ gridTemplateColumns: `repeat(${bucketCount}, minmax(0, 1fr))` }}
      >
        {buckets.map((b) => {
          const heightPct = b.count === 0 ? 6 : Math.max(18, Math.round((b.count / maxCount) * 100));
          return (
            <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="font-mono text-[11px] text-cyan-300 tabular-nums">{b.count}</span>
              <div className="w-full max-w-[38px] flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-md transition-all duration-300 ${
                    b.count > 0
                      ? 'bg-gradient-to-t from-indigo-600 to-cyan-400'
                      : 'bg-slate-800/70'
                  }`}
                  style={{ height: `${heightPct}%` }}
                  title={`${b.label}: ${b.count} saved activity event(s)`}
                />
              </div>
              <span className="font-mono text-[11px] text-slate-400">{b.label}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">
        Counts reflect real saved milestones, challenges, projects, resume updates, and applications in your Digital Twin.
      </p>
    </div>
  );
};

