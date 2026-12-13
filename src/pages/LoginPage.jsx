import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Shield,
  User,
  UserCheck,
} from 'lucide-react';
import { useAuth, getRememberedIdentifier } from '../context/AuthContext';
import { DEMO_CREDENTIALS_GUIDE } from '../data/mockUsers';
import { AuthBrandPanel } from '../components/auth/AuthBrandPanel';
import { getHomeRouteForRole } from '../components/auth/ProtectedRoute';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [role, setRole] = useState('admin');
  const [identifier, setIdentifier] = useState(() => getRememberedIdentifier());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState('');

  const validateForm = () => {
    const errors = {};
    const cleanId = identifier.trim();
    const digitsOnly = cleanId.replace(/\D/g, '');
    const isEmailLike = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId);
    const isPhoneLike = digitsOnly.length >= 10 && digitsOnly.length <= 13;

    if (!cleanId) {
      errors.identifier = 'Please enter your email address or phone number.';
    } else if (!isEmailLike && !isPhoneLike) {
      errors.identifier = 'Enter a valid email address or 10-digit phone number.';
    }

    if (!password) {
      errors.password = 'Please enter your password.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!validateForm()) return;

    const result = login({
      identifier,
      password,
      role,
      rememberMe,
    });

    if (!result.success) {
      setAuthError(result.error);
      return;
    }

    navigate(getHomeRouteForRole(result.user.role), { replace: true });
  };

  const handleFillDemo = (targetRole) => {
    const creds = DEMO_CREDENTIALS_GUIDE[targetRole];
    setRole(targetRole);
    setIdentifier(creds.email);
    setPassword(creds.password);
    setFieldErrors({});
    setAuthError('');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4ED] lg:flex-row">
      {/* Left Brand & Illustration Section */}
      <AuthBrandPanel />

      {/* Right Login Form Section */}
      <main className="flex flex-1 flex-col justify-between px-5 py-8 sm:px-10 lg:w-[46%] lg:px-12 xl:px-16">
        <div className="mx-auto my-auto w-full max-w-[440px]">
          <div className="rounded-2xl border border-[#E8E9E3] bg-white p-6 shadow-[0_6px_28px_rgba(18,61,53,0.06)] sm:p-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#26352F]">
                Welcome Back
              </h2>
              <p className="mt-1.5 text-sm text-[#77817A]">
                Sign in to manage your group&apos;s finances.
              </p>
            </div>

            {/* Role Selector */}
            <div className="mt-6">
              <label className="mb-2 block text-xs font-semibold tracking-wide text-[#77817A] uppercase">
                Sign In As
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/80 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRole('admin');
                    setAuthError('');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    role === 'admin'
                      ? 'bg-[#123D35] text-white shadow-xs'
                      : 'text-[#77817A] hover:text-[#26352F]'
                  }`}
                >
                  <Shield className={`h-3.5 w-3.5 ${role === 'admin' ? 'text-[#C6A66B]' : ''}`} />
                  Group Leader
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole('member');
                    setAuthError('');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                    role === 'member'
                      ? 'bg-[#123D35] text-white shadow-xs'
                      : 'text-[#77817A] hover:text-[#26352F]'
                  }`}
                >
                  <User className={`h-3.5 w-3.5 ${role === 'member' ? 'text-[#C6A66B]' : ''}`} />
                  Member
                </button>
              </div>
            </div>

            {/* Authentication Error Alert */}
            {authError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C85C55]/30 bg-[#C85C55]/8 px-3.5 py-3 text-xs text-[#C85C55]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Email / Phone Input */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-xs font-medium text-[#26352F]"
                >
                  Email Address / Phone Number
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    placeholder={
                      role === 'admin'
                        ? 'leader@shgconnect.in or +91 98204 51234'
                        : 'ananya@shgconnect.in or +91 98211 67890'
                    }
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                      setAuthError('');
                    }}
                    className={`w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#26352F] placeholder-[#77817A]/70 outline-none transition-colors focus:border-[#123D35] ${
                      fieldErrors.identifier ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
                    }`}
                  />
                </div>
                {fieldErrors.identifier && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#C85C55]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              {/* Password Input */}
              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-medium text-[#26352F]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      setAuthError('');
                    }}
                    className={`w-full rounded-xl border bg-white py-2.5 pl-10 pr-10 text-sm text-[#26352F] placeholder-[#77817A]/70 outline-none transition-colors focus:border-[#123D35] ${
                      fieldErrors.password ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#77817A] transition-colors hover:bg-[#F6F4ED] hover:text-[#26352F]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#C85C55]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#26352F] select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#E8E9E3] accent-[#123D35]"
                  />
                  Remember me
                </label>

                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#123D35] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>

              {/* Login Button */}
              <button
                type="submit"
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#123D35] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26]"
              >
                Sign In to {role === 'admin' ? 'Admin Dashboard' : 'Member Portal'}
                <ArrowRight className="h-4 w-4 text-[#C6A66B]" />
              </button>
            </form>

            {/* Demo Credentials Box for Testing Both Roles */}
            <div className="mt-6 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/75 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#123D35] uppercase">
                  <KeyRound className="h-3.5 w-3.5 text-[#C6A66B]" />
                  Frontend Demo Credentials
                </span>
                <span className="rounded-md bg-[#E6EAE6] px-2 py-0.5 text-[10px] font-medium text-[#26352F]">
                  Demo Auth Only
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleFillDemo('admin')}
                  className="flex flex-col items-start rounded-lg border border-[#E8E9E3] bg-white p-2.5 text-left transition-colors hover:border-[#123D35]/40 hover:bg-[#E6EAE6]/30"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#123D35]">
                    <UserCheck className="h-3 w-3 text-[#C6A66B]" />
                    Group Leader (Admin)
                  </span>
                  <span className="mt-1 font-mono text-[10px] text-[#26352F]">
                    leader@shgconnect.in
                  </span>
                  <span className="font-mono text-[10px] text-[#77817A]">
                    Pass: Leader@2026
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFillDemo('member')}
                  className="flex flex-col items-start rounded-lg border border-[#E8E9E3] bg-white p-2.5 text-left transition-colors hover:border-[#123D35]/40 hover:bg-[#E6EAE6]/30"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#123D35]">
                    <User className="h-3 w-3 text-[#32866A]" />
                    Member (Ananya)
                  </span>
                  <span className="mt-1 font-mono text-[10px] text-[#26352F]">
                    ananya@shgconnect.in
                  </span>
                  <span className="font-mono text-[10px] text-[#77817A]">
                    Pass: Member@2026
                  </span>
                </button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-[#77817A]">
                Click either card to auto-fill credentials. Backend JWT &amp; RBAC will replace this demo layer in the next phase.
              </p>
            </div>
          </div>

          <footer className="mt-6 text-center text-xs text-[#77817A]">
            &copy; 2026 SHGConnect. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}
