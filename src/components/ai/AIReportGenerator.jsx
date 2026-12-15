import { useEffect, useState } from 'react';
import { FileText, LoaderCircle, Printer, Sparkles } from 'lucide-react';
import { apiPost } from '../../services/apiClient';
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import { Card } from '../ui/Card';

const REPORT_SECTIONS = [
  ['monthlySummary', 'Monthly financial summary'],
  ['savingsPerformance', 'Savings performance'],
  ['loanRepaymentSummary', 'Loan and repayment summary'],
  ['contributionTrends', 'Contribution trends'],
];

function monthLabel(month) {
  return new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00.000Z`));
}

function metricValue(metric) {
  if (metric.value === null) return 'Not configured';
  return metric.format === 'currency'
    ? formatCurrency(metric.value)
    : Number(metric.value).toLocaleString();
}

export function AIReportGenerator({ role }) {
  const [month, setMonth] = useState(getTodayISO().slice(0, 7));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';

  useEffect(() => {
    const clearPrintMode = () => document.body.classList.remove('ai-report-printing');
    window.addEventListener('afterprint', clearPrintMode);
    return () => {
      window.removeEventListener('afterprint', clearPrintMode);
      clearPrintMode();
    };
  }, []);

  async function generateReport(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setReport(null);
    try {
      const response = await apiPost('/ai/report', { month });
      setReport(response.data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not generate the financial report.'));
    } finally {
      setLoading(false);
    }
  }

  function printReport() {
    document.body.classList.add('ai-report-printing');
    window.print();
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#123D35] text-[#C6A66B]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#26352F]">AI Financial Report Generator</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-[#77817A]">
              {isAdmin
                ? 'Generate an analysis of your group’s financial activity for a selected month.'
                : 'Generate an analysis of your own financial activity. Group-wide records are not included.'}
              {' '}Figures are calculated by SHGConnect; Gemini provides explanations only.
            </p>
          </div>
        </div>
        {report && (
          <button
            type="button"
            onClick={printReport}
            className="ai-report-control inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
          >
            <Printer className="h-4 w-4 text-[#123D35]" />
            Print report
          </button>
        )}
      </div>

      <form onSubmit={generateReport} className="ai-report-control flex flex-col gap-3 border-t border-[#E8E9E3] pt-4 sm:flex-row sm:items-end">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#526159]">
          Reporting month
          <input
            type="month"
            required
            max={getTodayISO().slice(0, 7)}
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setReport(null);
            }}
            className="rounded-xl border border-[#E8E9E3] bg-white px-3 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#32866A] focus:ring-2 focus:ring-[#32866A]/10"
          />
        </label>
        <button
          type="submit"
          disabled={loading || !month}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#123D35] px-4 text-xs font-semibold text-white hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {loading ? 'Generating…' : report ? 'Regenerate report' : 'Generate report'}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-[#C85C55]/20 bg-[#C85C55]/5 px-3 py-2.5 text-xs text-[#A3443E]" role="alert">
          {error}
        </div>
      )}

      {report && (
        <article className="ai-report-printable space-y-5 border-t border-[#E8E9E3] pt-5">
          <div className="hidden print:block">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#32866A]">SHGConnect · {report.scope === 'group' ? 'Group report' : 'Personal report'}</p>
            <h2 className="mt-1 text-xl font-bold text-[#123D35]">{monthLabel(report.month)} Financial Report</h2>
            <p className="mt-1 text-xs text-[#77817A]">
              Figures calculated from recorded financial data · Generated {new Date(report.generatedAt).toLocaleString()}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {report.metrics.map((metric) => (
              <div key={metric.key} className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/65 p-3.5">
                <p className="text-[11px] leading-4 text-[#77817A]">{metric.label}</p>
                <p className="mt-1.5 text-base font-semibold tabular-nums text-[#123D35]">{metricValue(metric)}</p>
                <p className="mt-1 text-[10px] text-[#77817A]">{metric.period}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            {REPORT_SECTIONS.map(([key, title]) => (
              <section key={key} className="print-break-inside-avoid">
                <h3 className="text-sm font-semibold text-[#26352F]">{title}</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-6 text-[#526159]">
                  {report.analysis[key]}
                </p>
              </section>
            ))}
            <section className="grid gap-4 sm:grid-cols-2 print-break-inside-avoid">
              <div>
                <h3 className="text-sm font-semibold text-[#26352F]">Key observations</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-5 text-[#526159]">
                  {report.analysis.keyObservations.map((observation, index) => (
                    <li key={`${index}-${observation}`}>{observation}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#26352F]">Suggested improvements</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-5 text-[#526159]">
                  {report.analysis.suggestedImprovements.map((suggestion, index) => (
                    <li key={`${index}-${suggestion}`}>{suggestion}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
          <p className="border-t border-[#E8E9E3] pt-3 text-[10px] leading-4 text-[#77817A]">
            AI-generated analysis is informational. Financial figures above are calculated from the application’s recorded data. Planned contributions are shown separately and are not included in savings.
          </p>
        </article>
      )}
    </Card>
  );
}
