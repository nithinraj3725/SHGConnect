export function getDashboardDateRange(dateRange, currentDate = new Date()) {
  if (dateRange === 'all') return {};

  const months = dateRange === '1m' ? 1 : dateRange === '3m' ? 3 : 6;
  const from = new Date(
    Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() - months + 1, 1)
  );

  return {
    from: from.toISOString().slice(0, 10),
    to: currentDate.toISOString().slice(0, 10),
  };
}
