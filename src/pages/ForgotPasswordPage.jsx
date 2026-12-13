import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Info, Mail } from 'lucide-react';
import { AuthBrandPanel } from '../components/auth/AuthBrandPanel';

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = identifier.trim();
    const digits = clean.replace(/\D/g, '');
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
    const isPhone = digits.length >= 10 && digits.length <= 13;

    if (!clean) {
      setError('Please enter your registered email address or phone number.');
      return;
    }
    if (!isEmail && !isPhone) {
      setError('Enter a valid email address or 10-digit phone number.');
      return;
    }

    setError('');
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4ED] lg:flex-row">
      <AuthBrandPanel />

      <main className="flex flex-1 flex-col justify-between px-5 py-8 sm:px-10 lg:w-[46%] lg:px-12 xl:px-16">
        <div className="mx-auto my-auto w-full max-w-[440px]">
          <div className="rounded-2xl border border-[#E8E9E3] bg-white p-6 shadow-[0_6px_28px_rgba(18,61,53,0.06)] sm:p-8">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#123D35] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </Link>

            <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#26352F]">
              Reset Password
            </h2>
            <p className="mt-1.5 text-sm text-[#77817A]">
              Enter your registered email or phone number to review password recovery instructions.
            </p>

            {submitted ? (
              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-[#32866A]/25 bg-[#32866A]/8 p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#32866A]" />
                    <div>
                      <p className="text-sm font-semibold text-[#26352F]">
                        Demo Recovery Request Logged
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#77817A]">
                        Because this is a frontend-only demonstration without a backend mail or SMS server, no real email or OTP has been sent to{' '}
                        <strong className="text-[#26352F]">{identifier}</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/80 p-3.5 text-xs text-[#77817A]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#123D35]" />
                  <span>
                    Please return to the login screen and use the documented demo credentials (
                    <span className="font-mono text-[#26352F]">Leader@2026</span> or{' '}
                    <span className="font-mono text-[#26352F]">Member@2026</span>) to access the platform.
                  </span>
                </div>

                <Link
                  to="/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#123D35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2C26]"
                >
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="forgot-identifier"
                    className="mb-1.5 block text-xs font-medium text-[#26352F]"
                  >
                    Email Address / Phone Number
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                    <input
                      id="forgot-identifier"
                      type="text"
                      placeholder="leader@shgconnect.in or +91 98204 51234"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setError('');
                      }}
                      className={`w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#26352F] placeholder-[#77817A]/70 outline-none transition-colors focus:border-[#123D35] ${
                        error ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
                      }`}
                    />
                  </div>
                  {error && (
                    <p className="mt-1.5 flex items-center gap-1 text-xs text-[#C85C55]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {error}
                    </p>
                  )}
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 px-3.5 py-2.5 text-[11px] text-[#77817A]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#123D35]" />
                  <span>
                    Demo mode: Email &amp; OTP delivery will be connected once the Express backend is integrated.
                  </span>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-[#123D35] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2C26]"
                >
                  Continue Recovery
                </button>
              </form>
            )}
          </div>

          <footer className="mt-6 text-center text-xs text-[#77817A]">
            &copy; 2026 SHGConnect. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}
