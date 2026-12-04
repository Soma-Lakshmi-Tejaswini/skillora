import React, { useState } from 'react';
import { Home } from 'lucide-react';
import { useSkillora } from '../context/SkilloraContext';

export const AuthPage: React.FC = () => {
  const { setActivePage, loginUser, signupUser, enterExampleMode, pendingPage } = useSkillora();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setLoading(true);
      if (mode === 'signup') {
        if (!name.trim()) throw new Error('Please enter your full name.');
        await signupUser(name, email, password);
      } else {
        await loginUser(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      <header className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActivePage('landing')}
          className="text-lg font-bold tracking-tight text-slate-100"
        >
          Skillora
        </button>
        <button
          type="button"
          onClick={() => setActivePage('landing')}
          className="px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 hover:text-white transition-colors flex items-center gap-1.5"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5 text-center">
            <p className="text-xs font-medium text-cyan-400">Career Digital Twin Access</p>
            <h1 className="text-2xl font-bold text-slate-100">
              {mode === 'signup' ? 'Create Your Skillora Account' : 'Sign In to Skillora'}
            </h1>
            <p className="text-xs text-slate-400">
              {pendingPage && pendingPage !== 'dashboard'
                ? 'Authenticate to jump straight into your selected workspace pillar and live AI tools.'
                : mode === 'signup'
                  ? 'Enter the full Skillora workspace with your verified Skill Passport, roadmap, projects, and live job matches.'
                  : 'Continue your career roadmap, assessments, and Digital Twin progress.'}
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#0E1525] border border-slate-800 space-y-5">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#070B14] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300" htmlFor="auth-name">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'signup'
                    ? 'Create Account & Enter Workspace'
                    : 'Sign In to Workspace'}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-800/80">
              <button
                type="button"
                disabled={loading}
                onClick={() => void enterExampleMode('dashboard')}
                className="w-full py-2.5 px-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 transition-colors"
              >
                Continue as Example Student (No Login Required)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
