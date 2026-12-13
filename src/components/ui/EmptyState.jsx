export function EmptyState({
  icon: Icon,
  title = 'No records found',
  description = 'Try adjusting your search or filter criteria.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E9E3] bg-[#F6F4ED]/40 px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6EAE6] text-[#123D35]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h4 className="text-sm font-semibold text-[#26352F]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#77817A]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-xl bg-[#123D35] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B2C26]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingState({ message = 'Loading financial records...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E6EAE6] border-t-[#123D35]" />
      <p className="mt-3 text-xs font-medium text-[#77817A]">{message}</p>
    </div>
  );
}
