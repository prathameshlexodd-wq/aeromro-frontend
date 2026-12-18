import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Plane, Lock, Mail, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { loginUser } from '../api/authApi';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const
    [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [planeLaunching, setPlaneLaunching] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const redirectPath = location.state?.from?.pathname || '/';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectPath, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectPath]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }
     setSubmitting(true);
    setPlaneLaunching(true);
    try {
      const [res] = await Promise.all([
        loginUser({ email, password }),
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
      const payload = res?.data || res;
      const accessToken = payload?.accessToken || payload?.token;
      const refreshToken = payload?.refreshToken || null;
      const userData = payload?.user;

      if (!accessToken || !userData) {
        throw new Error('Invalid authentication response from server.');
      }

      login(userData, accessToken, refreshToken);
    } catch (err) {
      setPlaneLaunching(false);
      const apiMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Unable to sign in. Please verify your credentials.';
      setErrorMessage(apiMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#040814] flex items-center justify-center px-4 py-12 overflow-hidden">
      {/* Option 1: Sapphire Aurora Mesh Background (Pure CSS) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(14, 165, 233, 0.24), transparent 45%), radial-gradient(circle at 80% 80%, rgba(37, 99, 235, 0.22), transparent 50%)'
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.14), transparent 55%)'
        }}
      />

      {/* Centered Frosted Login Card */}
      <div className="relative z-10 w-full max-w-[420px] rounded-xl bg-[#0b1220]/85 backdrop-blur-xl border border-sky-400/20 shadow-[0_24px_70px_rgba(2,132,199,0.22)] p-7 sm:p-8">
        {/* Top Glowing Accent Line */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-8 right-8 h-[2px] rounded-full bg-gradient-to-r from-transparent via-sky-400/70 to-transparent"
        />

        {/* Centered Brand & Workspace Header inside Card */}
        <div className="flex flex-col items-center text-center mb-7">
               <div
         className={`relative w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/30 mb-3.5 overflow-visible transition-all duration-300 ${
           planeLaunching ? 'ring-4 ring-sky-400/30 shadow-sky-400/50' : ''
         }`}
       >
         <Plane
           className={`w-5 h-5 ${planeLaunching ? 'animate-plane-takeoff' : ''}`}
           strokeWidth={2}
         />
       </div>

          <h1
            className="text-xl font-bold tracking-tight text-white leading-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AeroMRO
          </h1>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-sky-300/80 mt-2">
            Flight &amp; Maintenance Ops
          </span>

          <h2
            className="text-lg font-semibold text-slate-100 tracking-tight mt-5"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Sign in to your workspace
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Enter your authorized personnel credentials to continue.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-400"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Work Email
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@aeromro.com"
                disabled={submitting}
                className="w-full bg-[#090f1d]/90 border border-slate-700/80 rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 transition-all disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={submitting}
                className="w-full bg-[#090f1d]/90 border border-slate-700/80 rounded-lg pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 transition-all disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 rounded-lg shadow-lg shadow-sky-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}