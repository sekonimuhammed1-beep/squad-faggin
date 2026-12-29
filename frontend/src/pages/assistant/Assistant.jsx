
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  RefreshCw,
  AlertCircle,
  User,
  Database,
  Lightbulb,
  Package,
  RotateCcw,
} from 'lucide-react';

import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { apiRequest } from '../../lib/api.js';

const SUGGESTIONS = [
  'Which products need restocking?',
  'Give me an overview of my business.',
  'What should I pay attention to this week?',
  'How can I manage my inventory better?',
];

const inputClass =
  'max-h-32 min-h-12 flex-1 resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-navy placeholder:text-slate-400 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400';

function getAnswer(data) {
  if (typeof data === 'string') return data;

  return (
    data?.answer ||
    data?.response ||
    data?.message ||
    data?.content ||
    'The assistant returned a response without readable answer text.'
  );
}

function getSources(data) {
  const sources = data?.data_used || data?.sources || data?.data_sources;

  if (Array.isArray(sources)) return sources;
  if (typeof sources === 'string') return [sources];

  return [];
}

function getConfidence(data) {
  const value = data?.confidence;

  if (value == null) return null;
  if (typeof value === 'number') {
    return `${Math.round(value <= 1 ? value * 100 : value)}%`;
  }

  return String(value);
}

function Message({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isUser
            ? 'bg-brand text-white'
            : 'border border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-300'
        }`}
      >
        {isUser ? <User size={18} /> : <Bot size={19} />}
      </div>

      <div
        className={`min-w-0 max-w-[88%] rounded-2xl p-4 sm:max-w-[78%] ${
          isUser
            ? 'rounded-tr-sm bg-brand text-white'
            : 'rounded-tl-sm border border-cyan-100 bg-white text-navy dark:border-slate-700 dark:bg-slate-900 dark:text-white'
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-sm leading-7">
          {message.content}
        </p>

        {!isUser && (
          <>
            {message.fallback && (
              <div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                <strong>Database summary:</strong> The AI service was unavailable.
                This response comes from the backend's database fallback.
              </div>
            )}

            {message.sources?.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-700">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted">
                  <Database size={14} />
                  Data used
                </div>
                <div className="flex flex-wrap gap-2">
                  {message.sources.map((source, index) => (
                    <Badge key={`${source}-${index}`} variant="info">
                      {typeof source === 'string'
                        ? source
                        : source?.name || source?.label || 'Business data'}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {message.confidence && (
              <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                <Sparkles size={13} />
                Confidence: {message.confidence}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function InsightCard({ insight }) {
  const type = insight.type || 'general';
  const isStock = type.includes('stock');

  return (
    <div className="flex gap-3 rounded-xl border border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
      <div
        className={`mt-0.5 rounded-lg p-2 ${
          isStock
            ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400'
            : 'bg-brand/10 text-brand dark:bg-brand/20'
        }`}
      >
        {isStock ? <Package size={17} /> : <Lightbulb size={17} />}
      </div>

      <div className="min-w-0">
        <p className="text-sm leading-6 text-navy dark:text-slate-200">
          {insight.message || insight.description || 'Business insight available.'}
        </p>
      </div>
    </div>
  );
}

export default function Assistant() {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        "Hello! I'm your Ọja IQ Shop Assistant. Ask me about your sales, inventory, products, or business performance. I'll use available business data to help you make informed decisions.",
    },
  ]);

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [insights, setInsights] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState('');
  const [chatError, setChatError] = useState('');
  const [restock, setRestock] = useState([]);
  const [restockLoading, setRestockLoading] = useState(true);
  const [restockError, setRestockError] = useState('');

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const loadInsights = useCallback(async () => {
    setInsightsLoading(true);
    setInsightsError('');

    try {
      const data = await apiRequest('/ai/insights');
      setInsights(Array.isArray(data?.insights) ? data.insights : []);
    } catch (err) {
      setInsightsError(err.message || 'Unable to load insights.');
    } finally {
      setInsightsLoading(false);
    }
  }, []);

  const loadRestock = useCallback(async () => {
    setRestockLoading(true);
    setRestockError('');

    try {
      const data = await apiRequest('/ai/restock-recommendations');
      setRestock(Array.isArray(data) ? data : []);
    } catch (err) {
      setRestockError(err.message || 'Unable to load restock recommendations.');
    } finally {
      setRestockLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInsights();
    loadRestock();
  }, [loadInsights, loadRestock]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function sendMessage(value = question) {
    const trimmed = value.trim();

    if (!trimmed || sending) return;

    const userMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: trimmed,
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion('');
    setChatError('');
    setSending(true);

    try {
      const data = await apiRequest('/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });

      const assistantMessage = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: getAnswer(data),
        sources: getSources(data),
        confidence: getConfidence(data),
        fallback: data?.source === 'database_fallback',
      };

      setMessages((current) => [...current, assistantMessage]);
    } catch (err) {
      setChatError(err.message || 'Unable to reach the Shop Assistant.');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function retryLastQuestion() {
    const lastQuestion = [...messages]
      .reverse()
      .find((message) => message.role === 'user');

    if (lastQuestion) sendMessage(lastQuestion.content);
  }

  function clearConversation() {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content:
          'Conversation cleared. What would you like to understand about your business?',
      },
    ]);

    setChatError('');
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-muted">
            Your business intelligence companion
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy dark:text-white sm:text-3xl">
            Shop Assistant
          </h1>
          <p className="mt-1 text-sm text-muted">
            Ask questions and get insights from your business data.
          </p>
        </div>

        <Badge variant="success" dot>
          Assistant available
        </Badge>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <Card className="flex min-h-[650px] flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-navy px-4 py-4 text-white dark:border-slate-800 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 rounded-xl bg-white/10 p-2.5">
                <Bot size={22} />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-semibold">Ọja IQ Assistant</h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Business-aware AI assistant
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearConversation}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="shrink-0 rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw size={17} />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/50 sm:p-5">
            {messages.map((message) => (
              <Message key={message.id} message={message} />
            ))}

            {sending && (
              <div className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-300">
                  <Bot size={19} />
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-cyan-100 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center gap-2 text-sm text-muted">
                    <RefreshCw size={15} className="animate-spin" />
                    Checking your numbers...
                  </div>
                </div>
              </div>
            )}

            {chatError && (
              <div
                role="alert"
                className="ml-12 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/30"
              >
                <div className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <span>{chatError}</span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={retryLastQuestion}
                >
                  Retry question
                </Button>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <div className="border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            {messages.length <= 1 && (
              <div className="mb-4">
                <p className="mb-2 text-xs font-semibold text-muted">
                  TRY ASKING
                </p>

                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(suggestion)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-2 text-left text-xs text-muted transition hover:border-brand hover:text-brand disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask about your business..."
                maxLength={2000}
                className={inputClass}
              />

              <Button
                type="submit"
                disabled={!question.trim() || sending}
                className="h-12 w-12 shrink-0 px-0"
                aria-label="Send message"
              >
                <Send size={18} />
              </Button>
            </form>

            <p className="mt-2 text-center text-[11px] text-muted">
              Verify important business decisions against your records.
            </p>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-navy dark:text-white">
                  Business insights
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Observations from available business records
                </p>
              </div>

              <button
                type="button"
                onClick={loadInsights}
                disabled={insightsLoading}
                aria-label="Refresh insights"
                className="rounded-lg p-2 text-muted transition hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
              >
                <RefreshCw
                  size={16}
                  className={insightsLoading ? 'animate-spin' : ''}
                />
              </button>
            </div>

            {insightsLoading ? (
              <p className="py-8 text-center text-sm text-muted">
                Loading business insights...
              </p>
            ) : insightsError ? (
              <div className="py-5 text-center">
                <AlertCircle size={22} className="mx-auto text-red-500" />
                <p className="mt-2 text-sm text-muted">{insightsError}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={loadInsights}
                >
                  Retry
                </Button>
              </div>
            ) : insights.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                No insights available yet. More business activity may be needed.
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {insights.map((insight, index) => (
                  <InsightCard
                    key={insight.id || index}
                    insight={insight}
                  />
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-navy dark:text-white">
                  Restock recommendations
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Based on inventory and sales history
                </p>
              </div>
              <Package size={20} className="shrink-0 text-brand" />
            </div>

            {restockLoading ? (
              <p className="py-8 text-center text-sm text-muted">
                Checking stock recommendations...
              </p>
            ) : restockError ? (
              <div className="py-5 text-center">
                <p className="text-sm text-muted">{restockError}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={loadRestock}
                >
                  Retry
                </Button>
              </div>
            ) : restock.length === 0 ? (
              <div className="py-8 text-center">
                <Package size={25} className="mx-auto text-muted" />
                <p className="mt-2 text-sm text-muted">
                  No restock recommendations available.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {restock.map((item, index) => (
                  <div
                    key={item.product_id || item.id || index}
                    className="rounded-xl border border-slate-100 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-navy dark:text-white">
                        {item.product_name || item.name || 'Product'}
                      </p>
                      <Badge variant="warning">Restock</Badge>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      {item.quantity_on_hand != null && (
                        <span>Available: {item.quantity_on_hand}</span>
                      )}
                      {item.recommended_quantity != null && (
                        <span>Suggested: {item.recommended_quantity}</span>
                      )}
                      {item.days_of_cover_last_30d != null && (
                        <span>
                          Days of cover:{' '}
                          {Number(item.days_of_cover_last_30d).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-900 dark:bg-cyan-950/20">
            <div className="flex items-center gap-2 text-cyan-800 dark:text-cyan-300">
              <Database size={17} />
              <p className="text-sm font-semibold">Data integrity</p>
            </div>
            <p className="mt-2 text-xs leading-5 text-cyan-900/80 dark:text-cyan-200/80">
              The assistant is designed to use verified business records.
              If the AI service is unavailable, the insights panel can use
              database-backed summaries instead.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
