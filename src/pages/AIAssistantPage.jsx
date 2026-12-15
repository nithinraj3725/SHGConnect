import { useEffect, useRef, useState } from 'react';
import { Bot, LoaderCircle, Send, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiPost } from '../services/apiClient';
import { getApiErrorMessage } from '../utils/apiErrorMessage';
import { formatCurrency } from '../utils/formatters';
import { Card } from '../components/ui/Card';

const ADMIN_QUESTIONS = [
  'What is the total savings of our group?',
  'How much money is currently available for loans?',
  "Summarize this month's financial performance.",
  'Which members have outstanding loans?',
  "Explain our group's repayment performance.",
];

const MEMBER_QUESTIONS = [
  'How much have I saved?',
  'What is my outstanding loan balance?',
  'Show my repayment summary.',
  'Explain my financial statement.',
  'What is the difference between savings and loan repayments?',
];

function formatMetric(metric) {
  if (metric.value === null) return 'Not configured';
  return metric.format === 'currency'
    ? formatCurrency(metric.value)
    : Number(metric.value).toLocaleString();
}

export function AIAssistantPage() {
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const suggestions = isAdmin ? ADMIN_QUESTIONS : MEMBER_QUESTIONS;
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: isAdmin
        ? 'Ask about your group’s financial activity. I use verified group figures and show them separately from my explanation.'
        : 'Ask about your own financial activity. I can only access your personal records and verified balances.',
    },
  ]);
  const [input, setInput] = useState('');
  const [metrics, setMetrics] = useState([]);
  const [borrowers, setBorrowers] = useState(null);
  const [borrowersTruncated, setBorrowersTruncated] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const messageListRef = useRef(null);

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, pending]);

  async function sendMessage(message) {
    const text = message.trim();
    if (!text || pending) return;

    setMessages((current) => [...current, { role: 'user', content: text }]);
    setInput('');
    setError('');
    setPending(true);
    try {
      const response = await apiPost('/ai/chat', { message: text });
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: response.data.answer },
      ]);
      setMetrics(response.data.metrics || []);
      setBorrowers(response.data.borrowers || []);
      setBorrowersTruncated(Boolean(response.data.borrowersTruncated));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'The assistant could not answer. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#123D35] text-[#C6A66B]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#26352F]">AI Financial Assistant</h1>
            <p className="mt-1 text-xs text-[#77817A]">
              {isAdmin ? 'Group financial guidance from verified records.' : 'Private guidance from your own verified records.'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card padding="p-0" className="flex min-h-[560px] flex-col overflow-hidden">
          <div
            ref={messageListRef}
            aria-live="polite"
            className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
          >
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap ${
                    message.role === 'user'
                      ? 'rounded-br-md bg-[#123D35] text-white'
                      : 'rounded-bl-md border border-[#E8E9E3] bg-[#F6F4ED] text-[#26352F]'
                  }`}
                >
                  {message.role === 'assistant' && (
                    <span className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#32866A]">
                      <Bot className="h-3.5 w-3.5" />
                      SHGConnect Assistant
                    </span>
                  )}
                  {message.content}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex items-center gap-2 text-xs text-[#77817A]" role="status">
                <LoaderCircle className="h-4 w-4 animate-spin text-[#32866A]" />
                Checking your authorized financial records…
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mb-3 rounded-xl border border-[#C85C55]/20 bg-[#C85C55]/5 px-3 py-2 text-xs text-[#A3443E] sm:mx-6" role="alert">
              {error}
            </div>
          )}

          <div className="border-t border-[#E8E9E3] p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap gap-2">
              {suggestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={pending}
                  onClick={() => sendMessage(question)}
                  className="rounded-full border border-[#E8E9E3] bg-white px-3 py-1.5 text-left text-[11px] text-[#526159] transition-colors hover:border-[#32866A] hover:text-[#123D35] disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <label className="sr-only" htmlFor="ai-chat-input">Ask about your finances</label>
              <textarea
                id="ai-chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleSubmit(event);
                  }
                }}
                maxLength={2000}
                rows={2}
                placeholder="Ask a financial question…"
                className="min-h-12 flex-1 resize-y rounded-xl border border-[#E8E9E3] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#32866A] focus:ring-2 focus:ring-[#32866A]/10"
              />
              <button
                type="submit"
                disabled={pending || !input.trim()}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#123D35] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
            <p className="mt-2 text-[10px] text-[#77817A]">
              Verified figures are shown separately. Do not include passwords or other sensitive information in your question.
            </p>
          </div>
        </Card>

        <aside className="space-y-4">
          <Card className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-[#26352F]">Verified figures</h2>
              <p className="mt-1 text-[11px] leading-5 text-[#77817A]">
                {isAdmin ? 'Group figures from the backend.' : 'Only figures from your own account.'}
              </p>
            </div>
            {metrics.length === 0 ? (
              <p className="rounded-lg bg-[#F6F4ED] p-3 text-xs text-[#77817A]">
                Ask a question to load the latest verified figures.
              </p>
            ) : (
              <dl className="space-y-3">
                {metrics.map((metric) => (
                  <div key={metric.key} className="border-t border-[#E8E9E3] pt-3 first:border-0 first:pt-0">
                    <dt className="text-[11px] text-[#77817A]">{metric.label}</dt>
                    <dd className="mt-1 text-sm font-semibold tabular-nums text-[#123D35]">
                      {formatMetric(metric)}
                    </dd>
                    {metric.period?.includes('planned') && (
                      <p className="mt-0.5 text-[10px] text-[#77817A]">Planned contributions are not included in savings.</p>
                    )}
                  </div>
                ))}
              </dl>
            )}
          </Card>

          {isAdmin && borrowers !== null && (
            <Card>
              <h2 className="text-sm font-semibold text-[#26352F]">Members with outstanding loans</h2>
              {borrowers.length === 0 ? (
                <p className="mt-2 text-xs text-[#77817A]">No outstanding member loans were found.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#E8E9E3]">
                  {borrowers.map((borrower) => (
                    <li key={borrower.memberCode} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                      <span>
                        <span className="block font-medium text-[#26352F]">{borrower.memberName}</span>
                        <span className="text-[10px] text-[#77817A]">{borrower.memberCode}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-[#D49B42]">
                        {formatCurrency(borrower.outstanding)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {borrowersTruncated && (
                <p className="mt-2 text-[10px] text-[#77817A]">Showing the first one hundred matching loans.</p>
              )}
              <p className="mt-2 text-[10px] text-[#77817A]">Visible only to administrators.</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
