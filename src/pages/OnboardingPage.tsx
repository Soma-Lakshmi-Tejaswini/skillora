import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';
import type { EducationStage, ExperienceLevel, StudentTwin, WorkMode } from '../types/skillora';

const CAREER_OPTIONS = [
  'AI Engineer',
  'Software Developer',
  'Data Scientist',
  'Data Analyst',
  'Cloud Engineer',
  'Cybersecurity Analyst',
  'UI/UX Designer',
];

const SKILL_SUGGESTIONS = [
  'Python',
  'Java',
  'SQL',
  'JavaScript',
  'TypeScript',
  'React',
  'Machine Learning',
  'Data Structures',
  'Git',
  'Docker',
  'Figma',
  'Linux',
];

export const OnboardingPage: React.FC = () => {
  const { twin, apiFetch, updateTwinState, setActivePage } = useSkillora();

  const [name, setName] = useState(twin?.name || '');
  const [educationStage, setEducationStage] = useState<EducationStage>(
    twin?.educationStage || 'Undergraduate'
  );
  const [education, setEducation] = useState(twin?.education || 'B.Tech Computer Science');
  const [year, setYear] = useState(twin?.year || '3rd Year');
  const [careerGoal, setCareerGoal] = useState(twin?.careerGoal || 'AI Engineer');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    twin?.experienceLevel || 'Beginner'
  );
  const [preferredLocation, setPreferredLocation] = useState(
    twin?.preferredLocation || 'Bengaluru, India'
  );
  const [preferredWorkMode, setPreferredWorkMode] = useState<WorkMode>(
    twin?.preferredWorkMode || 'Hybrid'
  );
  const [weeklyStudyHours, setWeeklyStudyHours] = useState(twin?.weeklyStudyHours || 12);
  const [skills, setSkills] = useState<string[]>(
    twin?.skills.map((s) => s.name) || ['Python', 'SQL']
  );
  const [skillInput, setSkillInput] = useState('');
  const [interestsText, setInterestsText] = useState(
    twin?.interests.join(', ') || 'Artificial Intelligence, Software Development'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addSkill = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean]);
    }
    setSkillInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !education.trim() || skills.length === 0) {
      setError('Please enter your name, degree/education, and at least one current skill.');
      return;
    }
    try {
      setSaving(true);
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<{ twin: StudentTwin }>('/api/twin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          educationStage,
          education,
          degree: education,
          year,
          careerGoal,
          experienceLevel,
          preferredLocation,
          preferredWorkMode,
          weeklyStudyHours: Number(weeklyStudyHours),
          skillsList: skills,
          interests,
          onboarded: true,
        }),
      });
      updateTwinState(res.twin);
      setActivePage('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save onboarding profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-cyan-400">Digital Twin Calibration</p>
          <h2 className="text-2xl font-bold text-slate-100 mt-1">
            Set Up Your Skillora Student Profile
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-300 hover:text-slate-100"
        >
          Open Dashboard
        </button>
      </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-xl bg-[#0E1525] border border-slate-800 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-name">
                Full Name
              </label>
              <input
                id="ob-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-stage">
                Education Stage
              </label>
              <select
                id="ob-stage"
                value={educationStage}
                onChange={(e) => setEducationStage(e.target.value as EducationStage)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <option value="Class 10">Class 10</option>
                <option value="Intermediate (11th-12th)">Intermediate (11th-12th)</option>
                <option value="Undergraduate">Undergraduate</option>
                <option value="Graduate">Graduate</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-edu">
                Degree &amp; Education
              </label>
              <input
                id="ob-edu"
                type="text"
                required
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="e.g., B.Tech Computer Science or Class 10 / MPC"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-year">
                Academic Year / Stage
              </label>
              <select
                id="ob-year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
                <option value="Fresh Graduate">Fresh Graduate</option>
                <option value="Job Seeker">Job Seeker</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-goal">
                Primary Career Goal
              </label>
              <select
                id="ob-goal"
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {CAREER_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-exp">
                Current Experience Level
              </label>
              <select
                id="ob-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-mode">
                Preferred Work Mode
              </label>
              <select
                id="ob-mode"
                value={preferredWorkMode}
                onChange={(e) => setPreferredWorkMode(e.target.value as WorkMode)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="On-site">On-site</option>
                <option value="Any">Any</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-loc">
                Preferred Work Location
              </label>
              <input
                id="ob-loc"
                type="text"
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                placeholder="e.g., Bengaluru, India or Remote"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300" htmlFor="ob-hours">
                Weekly Study Commitment (Hours)
              </label>
              <input
                id="ob-hours"
                type="number"
                min={2}
                max={60}
                value={weeklyStudyHours}
                onChange={(e) => setWeeklyStudyHours(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 font-mono tabular-nums focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <label htmlFor="ob-skill-input" className="block text-xs font-medium text-slate-300">
              Current Skills
            </label>
            <div className="flex gap-2">
              <input
                id="ob-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill(skillInput);
                  }
                }}
                placeholder="Type a skill and press Add (e.g., PyTorch)"
                className="flex-1 px-3.5 py-2 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => addSkill(skillInput)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {skills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setSkills((prev) => prev.filter((s) => s !== skill))}
                  className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-xs text-indigo-200 flex items-center gap-1.5 hover:bg-rose-500/15 hover:border-rose-500/30"
                >
                  <span>{skill}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-400">
              <span>Quick add:</span>
              {SKILL_SUGGESTIONS.filter((s) => !skills.includes(s)).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => addSkill(sug)}
                  className="text-cyan-400 hover:text-cyan-300 underline-offset-2 hover:underline"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300" htmlFor="ob-interests">
              Interests (comma-separated)
            </label>
            <input
              id="ob-interests"
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Artificial Intelligence, Cloud Systems, Product Engineering"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              Skip for now
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving Digital Twin...' : 'Save Profile & Open Dashboard'}</span>
            </button>
          </div>
        </form>
    </div>
  );
};
