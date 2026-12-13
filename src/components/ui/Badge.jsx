const VARIANT_CLASSES = {
  success: 'bg-[#32866A]/10 text-[#32866A] border-[#32866A]/20',
  warning: 'bg-[#D49B42]/12 text-[#A77421] border-[#D49B42]/25',
  danger: 'bg-[#C85C55]/10 text-[#C85C55] border-[#C85C55]/20',
  emerald: 'bg-[#123D35]/10 text-[#123D35] border-[#123D35]/20',
  gold: 'bg-[#C6A66B]/15 text-[#8A6D35] border-[#C6A66B]/30',
  neutral: 'bg-[#E6EAE6] text-[#26352F] border-[#E8E9E3]',
};

const DOT_CLASSES = {
  success: 'bg-[#32866A]',
  warning: 'bg-[#D49B42]',
  danger: 'bg-[#C85C55]',
  emerald: 'bg-[#123D35]',
  gold: 'bg-[#C6A66B]',
  neutral: 'bg-[#77817A]',
};

export function Badge({ children, variant = 'neutral', dot = false, className = '' }) {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;
  const dotColor = DOT_CLASSES[variant] || DOT_CLASSES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}

export function getTransactionTypeBadge(type) {
  switch (type) {
    case 'Contribution':
      return <Badge variant="success" dot>Contribution</Badge>;
    case 'Loan Disbursement':
      return <Badge variant="warning" dot>Loan Disbursed</Badge>;
    case 'Repayment':
      return <Badge variant="emerald" dot>Repayment</Badge>;
    case 'Correction':
      return <Badge variant="danger" dot>Correction</Badge>;
    default:
      return <Badge variant="neutral">{type}</Badge>;
  }
}

export function getStatusBadge(status) {
  switch (status) {
    case 'Active':
      return <Badge variant="success" dot>Active</Badge>;
    case 'Inactive':
      return <Badge variant="neutral" dot>Inactive</Badge>;
    case 'Repaid':
    case 'Completed':
      return <Badge variant="success" dot>{status}</Badge>;
    case 'Disbursed':
      return <Badge variant="gold" dot>Disbursed</Badge>;
    case 'Pending':
      return <Badge variant="warning" dot>Pending</Badge>;
    case 'Posted':
      return <Badge variant="danger" dot>Audit Posted</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
}
