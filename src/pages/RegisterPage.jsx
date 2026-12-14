import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock, Mail, Phone, User } from 'lucide-react';
import { AuthBrandPanel } from '../components/auth/AuthBrandPanel';
import { registerMember } from '../services/authService';

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  groupCode: '',
  password: '',
  confirmPassword: '',
};

function validateForm(form) {
  const errors = {};
  const email = form.email.trim();
  const phone = form.phone.trim();
  const phoneDigits = phone.replace(/\D/g, '');
  const passwordBytes = new TextEncoder().encode(form.password).length;

  if (form.fullName.trim().length < 2) {
    errors.fullName = 'Enter your full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!/^[\d\s()+.-]+$/.test(phone) || phoneDigits.length < 10 || phoneDigits.length > 13) {
    errors.phone = 'Enter a valid phone number with 10 to 13 digits.';
  }
  if (!/^[a-z0-9_-]{3,64}$/i.test(form.groupCode.trim())) {
    errors.groupCode = 'Enter a valid group registration code.';
  }
  if (passwordBytes < 12 || passwordBytes > 72) {
    errors.password = 'Password must be between 12 and 72 bytes.';
  }
  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = validateForm(form);
    setFieldErrors(errors);
    setSubmitError('');
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      await registerMember({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        groupCode: form.groupCode.trim().toUpperCase(),
      });
      navigate('/login', {
        replace: true,
        state: { registrationSuccess: true, registeredEmail: form.email.trim() },
      });
    } catch (error) {
      setSubmitError(error.message || 'Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = (field) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#26352F] placeholder-[#77817A]/70 outline-none transition-colors focus:border-[#123D35] ${
      fieldErrors[field] ? 'border-[#C85C55]' : 'border-[#E8E9E3]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4ED] lg:flex-row">
      <AuthBrandPanel />
      <main className="flex flex-1 flex-col justify-between px-5 py-8 sm:px-10 lg:w-[46%] lg:px-12 xl:px-16">
        <div className="mx-auto my-auto w-full max-w-[500px]">
          <div className="rounded-2xl border border-[#E8E9E3] bg-white p-6 shadow-[0_6px_28px_rgba(18,61,53,0.06)] sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-[#26352F]">
              Create an account
            </h2>
            <p className="mt-1.5 text-sm text-[#77817A]">
              Join your self-help group with its registration code.
            </p>

            {submitError && (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#C85C55]/30 bg-[#C85C55]/8 px-3.5 py-3 text-xs text-[#C85C55]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="register-name" className="mb-1.5 block text-xs font-medium text-[#26352F]">Full name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                  <input id="register-name" autoComplete="name" value={form.fullName} onChange={(event) => updateField('fullName', event.target.value)} className={`${inputClass('fullName')} pl-10`} />
                </div>
                {fieldErrors.fullName && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.fullName}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-email" className="mb-1.5 block text-xs font-medium text-[#26352F]">Email address</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                    <input id="register-email" type="email" autoComplete="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} className={`${inputClass('email')} pl-10`} />
                  </div>
                  {fieldErrors.email && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.email}</p>}
                </div>
                <div>
                  <label htmlFor="register-phone" className="mb-1.5 block text-xs font-medium text-[#26352F]">Phone number</label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                    <input id="register-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(event) => updateField('phone', event.target.value)} className={`${inputClass('phone')} pl-10`} />
                  </div>
                  {fieldErrors.phone && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.phone}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="register-group-code" className="mb-1.5 block text-xs font-medium text-[#26352F]">Group registration code</label>
                <input id="register-group-code" autoComplete="off" value={form.groupCode} onChange={(event) => updateField('groupCode', event.target.value)} className={inputClass('groupCode')} />
                {fieldErrors.groupCode && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.groupCode}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-password" className="mb-1.5 block text-xs font-medium text-[#26352F]">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77817A]" />
                    <input id="register-password" type="password" autoComplete="new-password" value={form.password} onChange={(event) => updateField('password', event.target.value)} className={`${inputClass('password')} pl-10`} />
                  </div>
                  {fieldErrors.password && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.password}</p>}
                </div>
                <div>
                  <label htmlFor="register-confirm-password" className="mb-1.5 block text-xs font-medium text-[#26352F]">Confirm password</label>
                  <input id="register-confirm-password" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => updateField('confirmPassword', event.target.value)} className={inputClass('confirmPassword')} />
                  {fieldErrors.confirmPassword && <p className="mt-1 text-xs text-[#C85C55]">{fieldErrors.confirmPassword}</p>}
                </div>
              </div>

              <button type="submit" disabled={isSubmitting} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#123D35] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-70">
                {isSubmitting ? 'Creating account...' : 'Create account'}
                <ArrowRight className="h-4 w-4 text-[#C6A66B]" />
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#77817A]">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#123D35] hover:underline">Sign in</Link>
            </p>
          </div>
          <footer className="mt-6 text-center text-xs text-[#77817A]">
            &copy; 2026 SHGConnect. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}
