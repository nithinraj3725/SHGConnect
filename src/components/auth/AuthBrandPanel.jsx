import { PiggyBank, ShieldCheck, FileText } from 'lucide-react';
import { Logo } from '../ui/Logo';

const HIGHLIGHTS = [
  {
    icon: PiggyBank,
    title: 'Transparent Savings Management',
    desc: 'Track weekly deposits and group corpus growth in real time.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Loan Tracking',
    desc: 'Automated pool checks and clear installment balances.',
  },
  {
    icon: FileText,
    title: 'Clear Financial Records',
    desc: 'Auditable member passbooks and export-ready ledgers.',
  },
];

export function AuthBrandPanel() {
  return (
    <section className="relative flex flex-col justify-between overflow-hidden bg-[#123D35] px-7 py-8 text-white sm:px-10 sm:py-10 lg:w-[54%] lg:px-14 lg:py-12">
      {/* Subtle Geometric Decorative Background Pattern */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="shg-grid-pattern"
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke="#C6A66B"
              strokeWidth="0.8"
            />
            <circle cx="0" cy="0" r="1.5" fill="#C6A66B" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#shg-grid-pattern)" />
      </svg>

      {/* Subtle architectural circles */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-[#C6A66B]/15 bg-[#0B2C26]/40"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border border-white/10 bg-[#0B2C26]/35"
        aria-hidden="true"
      />

      {/* Top: Brand Logo */}
      <div className="relative z-10 flex items-center justify-between">
        <Logo light />
        <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#C6A66B]/30 bg-[#0B2C26]/60 px-3 py-1 text-[11px] font-medium text-[#C6A66B]">
          Self-Help Group Platform
        </span>
      </div>

      {/* Center: Headline, Supporting Copy & Financial Illustration */}
      <div className="relative z-10 my-8 lg:my-10">
        <h1 className="max-w-xl text-2xl font-bold leading-[1.2] tracking-tight text-white sm:text-3xl xl:text-[36px]">
          Empowering Communities Through{' '}
          <span className="text-[#C6A66B]">Financial Transparency.</span>
        </h1>

        <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/75">
          SHGConnect simplifies weekly member contributions, revolving loan
          disbursements, and repayment tracking into one trustworthy, audit-ready
          workspace built for self-help groups.
        </p>

        {/* Sophisticated Financial Growth Visual */}
        <div className="mt-7 max-w-lg rounded-2xl border border-white/12 bg-[#0B2C26]/75 p-4.5 shadow-[0_16px_40px_rgba(0,0,0,0.2)] backdrop-blur-xs">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-[#C6A66B] uppercase">
                Group Financial Overview
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                Live totals load after sign-in
              </p>
            </div>
            <span className="rounded-full bg-[#32866A]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7B7]">
              Backend data
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
              <p className="text-[10px] text-white/60">Group Savings</p>
              <p className="mt-1 text-xs font-semibold text-white">
                View after sign-in
              </p>
            </div>
            <div className="rounded-xl border border-[#C6A66B]/25 bg-[#C6A66B]/10 p-2.5">
              <p className="text-[10px] text-[#C6A66B]">Available Pool</p>
              <p className="mt-1 text-xs font-semibold text-white">
                View after sign-in
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.04] p-2.5">
              <p className="text-[10px] text-white/60">Recovery Rate</p>
              <p className="mt-1 text-xs font-semibold text-[#6EE7B7]">
                See Reports
              </p>
            </div>
          </div>

          {/* Minimalist SVG Growth Curve */}
          <div className="mt-3.5">
            <p className="mb-1 text-[10px] text-white/55">
              Decorative illustration; live analytics appear after sign-in.
            </p>
            <svg
              viewBox="0 0 420 68"
              className="h-14 w-full"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="authCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C6A66B" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#C6A66B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M6 56 C70 50, 115 40, 175 38 C235 36, 275 20, 330 16 C365 13, 392 9, 414 6 L414 66 L6 66 Z"
                fill="url(#authCurveFill)"
              />
              <path
                d="M6 56 C70 50, 115 40, 175 38 C235 36, 275 20, 330 16 C365 13, 392 9, 414 6"
                stroke="#C6A66B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="175" cy="38" r="3.5" fill="#123D35" stroke="#C6A66B" strokeWidth="2" />
              <circle cx="330" cy="16" r="3.5" fill="#123D35" stroke="#C6A66B" strokeWidth="2" />
              <circle cx="414" cy="6" r="4" fill="#C6A66B" />
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom: 3 Feature Highlights */}
      <div className="relative z-10 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 sm:grid-cols-3">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C6A66B]/30 bg-[#0B2C26] text-[#C6A66B]">
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-white/65">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
