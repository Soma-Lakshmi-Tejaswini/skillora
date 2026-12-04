import React from 'react';
import { BookOpen, FlaskConical } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';

interface LearningLabSwitcherProps {
  active: 'learning' | 'project-lab';
}

export const LearningLabSwitcher: React.FC<LearningLabSwitcherProps> = ({ active }) => {
  const { setActivePage } = useSkillora();

  return (
    <div className="p-2 rounded-xl bg-[#0E1525] border border-slate-800/90 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
      <button
        type="button"
        onClick={() => setActivePage('roadmap')}
        className={`flex-1 py-3 px-4 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 border ${
          active === 'learning'
            ? 'bg-indigo-600 border-indigo-500 text-white'
            : 'bg-[#070B14] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
        }`}
      >
        <BookOpen className="w-4 h-4 shrink-0" />
        <span>Learning</span>
        <span
          className={`text-xs font-normal hidden md:inline ${
            active === 'learning' ? 'text-indigo-100' : 'text-slate-400'
          }`}
        >
          · Path, Videos &amp; Practice
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActivePage('project-lab')}
        className={`flex-1 py-3 px-4 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 border ${
          active === 'project-lab'
            ? 'bg-cyan-600 border-cyan-500 text-white'
            : 'bg-[#070B14] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
        }`}
      >
        <FlaskConical className="w-4 h-4 shrink-0" />
        <span>Project Lab</span>
        <span
          className={`text-xs font-normal hidden md:inline ${
            active === 'project-lab' ? 'text-cyan-50' : 'text-slate-400'
          }`}
        >
          · Interest Projects &amp; AI Guide
        </span>
      </button>
    </div>
  );
};
