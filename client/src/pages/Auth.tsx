import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, Mail, Lock, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Logo from '../components/Logo';

type Mode = 'signin' | 'signup';

export default function Auth() {
  const navigate = useNavigate();
  const [mode, setMode]               = useState<Mode>('signin');
  const [email, setEmail]             = useState('');
  const [password, setPassword]       = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPass, setShowPass]       = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [success, setSuccess]         = useState<string | null>(null);
  const [showResend, setShowResend]   = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setSuccess(null);
    setShowResend(false);
  }

  async function handleResend() {
    setResendLoading(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    setResendLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setShowResend(false);
      setSuccess('Confirmation email resent — check your inbox (and spam folder).');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setShowResend(false);
    setLoading(true);

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setShowResend(true);
            throw new Error('Your email is not confirmed yet. Check your inbox or resend the confirmation below.');
          }
          throw error;
        }
        navigate('/app');
      } else {
        if (!displayName.trim()) throw new Error('Please enter your display name.');
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) {
          if (error.message.toLowerCase().includes('already registered') ||
              error.message.toLowerCase().includes('already exists') ||
              error.message.toLowerCase().includes('user already')) {
            setMode('signin');
            setSuccess('You already have an account — just sign in below.');
            return;
          }
          throw error;
        }
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) {
          setMode('signin');
          setSuccess('Account created! Check your email to confirm, then sign in.');
        } else {
          navigate('/app');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#020817] flex flex-col items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:64px_64px]" />
      <div className="absolute top-1/4 -left-40 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-40 w-80 h-80 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

      <button
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 flex items-center gap-1.5 text-white/40 hover:text-white/80 text-sm transition-colors duration-200"
      >
        <ArrowLeft size={15} />
        Back to home
      </button>

      <div className="relative w-full max-w-sm">
        <div className="flex justify-center mb-8">
          <Logo size={40} wordmarkSize="text-xl" />
        </div>

        <div className="bg-white/[0.03] border border-white/[0.09] rounded-2xl p-8 shadow-[0_32px_80px_rgba(0,0,0,0.5)] backdrop-blur-sm">
          {/* Tab switcher */}
          <div className="flex bg-white/[0.04] rounded-lg p-1 mb-7">
            {(['signin', 'signup'] as const).map((m) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                className={`flex-1 py-1.5 text-sm font-semibold rounded-md transition-all duration-200 ${
                  mode === m
                    ? 'bg-white/10 text-white shadow-sm'
                    : 'text-white/40 hover:text-white/70'
                }`}
              >
                {m === 'signin' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>

          <div className="mb-6">
            <h1 className="text-white text-lg font-bold leading-tight">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-white/40 text-xs mt-1">
              {mode === 'signin'
                ? 'Sign in to access your rooms'
                : 'Start coding with your team for free'}
            </p>
          </div>

          {success && (
            <div className="mb-5 px-4 py-3 rounded-lg bg-green-500/10 border border-green-500/25 text-green-400 text-xs leading-relaxed">
              {success}
            </div>
          )}

          {error && (
            <div className="mb-5 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-xs leading-relaxed space-y-2">
              <p>{error}</p>
              {showResend && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading}
                  className="text-blue-400 hover:text-blue-300 font-medium transition-colors disabled:opacity-50"
                >
                  {resendLoading ? 'Sending…' : '↻ Resend confirmation email'}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="text-white/50 text-xs block mb-1.5">Display name</label>
                <div className="relative">
                  <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Priya"
                    autoFocus
                    autoComplete="name"
                    className="w-full bg-white/[0.05] text-white text-sm rounded-lg pl-9 pr-3 py-2.5 border border-white/[0.09] focus:border-blue-500/60 focus:outline-none placeholder:text-white/20 transition-colors duration-150"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-white/50 text-xs block mb-1.5">Email</label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoFocus={mode === 'signin'}
                  autoComplete="email"
                  required
                  className="w-full bg-white/[0.05] text-white text-sm rounded-lg pl-9 pr-3 py-2.5 border border-white/[0.09] focus:border-blue-500/60 focus:outline-none placeholder:text-white/20 transition-colors duration-150"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-white/50 text-xs">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!email) { setError('Enter your email first.'); return; }
                      setLoading(true);
                      const { error } = await supabase.auth.resetPasswordForEmail(email);
                      setLoading(false);
                      if (error) setError(error.message);
                      else setSuccess('Password reset email sent!');
                    }}
                    className="text-[11px] text-blue-400/70 hover:text-blue-400 transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Min. 6 characters' : '••••••••'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  className="w-full bg-white/[0.05] text-white text-sm rounded-lg pl-9 pr-10 py-2.5 border border-white/[0.09] focus:border-blue-500/60 focus:outline-none placeholder:text-white/20 transition-colors duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60 transition-colors"
                >
                  {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 rounded-xl font-semibold text-sm text-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 hover:shadow-[0_0_28px_rgba(99,102,241,0.45)]"
            >
              {loading
                ? (mode === 'signin' ? 'Signing in…' : 'Creating account…')
                : (mode === 'signin' ? 'Sign In →' : 'Create Account →')}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-white/30">
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              className="text-blue-400 hover:text-blue-300 font-medium transition-colors"
            >
              {mode === 'signin' ? 'Sign up free' : 'Sign in'}
            </button>
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] text-white/20">
          By continuing you agree to our{' '}
          <span className="text-white/35 cursor-pointer hover:text-white/60 transition-colors">Terms</span>{' '}
          and{' '}
          <span className="text-white/35 cursor-pointer hover:text-white/60 transition-colors">Privacy Policy</span>.
        </p>
      </div>
    </div>
  );
}
