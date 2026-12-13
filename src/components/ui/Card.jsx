export function Card({ children, className = '', padding = 'p-5 sm:p-6' }) {
  return (
    <div
      className={`rounded-2xl border border-[#E8E9E3] bg-white shadow-[0_1px_3px_rgba(18,61,53,0.04)] transition-shadow ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  badgeText,
  badgeVariant = 'success',
  icon: Icon,
  accent = 'emerald', // 'emerald' | 'gold' | 'sage' | 'warning'
  highlight = false,
}) {
  const accentStyles = {
    emerald: 'bg-[#123D35]/8 text-[#123D35] border-[#123D35]/15',
    gold: 'bg-[#C6A66B]/15 text-[#9B7B3E] border-[#C6A66B]/25',
    sage: 'bg-[#E6EAE6] text-[#123D35] border-[#D5DDD5]',
    warning: 'bg-[#D49B42]/12 text-[#A77421] border-[#D49B42]/25',
    success: 'bg-[#32866A]/10 text-[#32866A] border-[#32866A]/20',
  };

  const badgeColors = {
    success: 'text-[#32866A] bg-[#32866A]/10',
    warning: 'text-[#A77421] bg-[#D49B42]/12',
    gold: 'text-[#8A6D35] bg-[#C6A66B]/15',
    neutral: 'text-[#77817A] bg-[#E6EAE6]',
  };

  return (
    <div
      className={`group rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(18,61,53,0.06)] ${
        highlight
          ? 'border-[#C6A66B]/50 bg-white ring-1 ring-[#C6A66B]/20 shadow-[0_2px_10px_rgba(198,166,107,0.08)]'
          : 'border-[#E8E9E3] bg-white shadow-[0_1px_3px_rgba(18,61,53,0.04)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-[#77817A] uppercase">
            {title}
          </p>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#26352F] tabular-nums sm:text-[26px]">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              accentStyles[accent] || accentStyles.emerald
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E9E3]/70 pt-3">
        <span className="text-xs text-[#77817A]">{subtitle}</span>
        {badgeText && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              badgeColors[badgeVariant] || badgeColors.neutral
            }`}
          >
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}
