import { useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Send, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchEvents } from '../../services/api';
import { fetchInventoryItems, fetchMenus, fetchRecipes } from '../../services/cateringInventoryService';
import { invokeAiAssistant } from '../../services/aiService';
import { formatCurrency } from '../../lib/formatters';
import { getProperIngredientName } from '../../lib/ingredientNames';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

const STARTER_PROMPTS = [
  'Suggest a 500-guest Dum Biryani wedding menu with Khatta, Raita & Gongura',
  'Write a polite WhatsApp payment reminder in Telugu/Urdu',
  'Which inventory items are low right now?',
  'Give pricing & profit tips for my upcoming events',
];

function stripMarkdownForCopy(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

/**
 * Renders AI responses cleanly as headings, bold labels, bullet/numbered lists,
 * and subtle dividers instead of raw Markdown symbols.
 */
function FormattedAiText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(
        <hr key={`hr-${idx}`} className="my-2 border-[var(--border-subtle)]" />
      );
      return;
    }

    const headingMatch = trimmed.match(/^#{1,6}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <p
          key={`h-${idx}`}
          className="pt-1 text-[12px] font-bold tracking-tight text-champagne-800 dark:text-champagne-300"
        >
          {renderInlineBold(headingMatch[1].replace(/\*\*/g, ''))}
        </p>
      );
      return;
    }

    const bulletMatch = rawLine.match(/^(\s*)[*•-]\s+(.*)$/);
    if (bulletMatch) {
      const indent = Math.min(Math.floor(bulletMatch[1].length / 2), 2);
      blocks.push(
        <div
          key={`b-${idx}`}
          className={`flex items-start gap-1.5 leading-relaxed ${
            indent === 1 ? 'pl-4' : indent >= 2 ? 'pl-7' : ''
          }`}
        >
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-champagne-500" />
          <p className="min-w-0 flex-1">{renderInlineBold(bulletMatch[2])}</p>
        </div>
      );
      return;
    }

    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      blocks.push(
        <div key={`n-${idx}`} className="flex items-start gap-1.5 leading-relaxed">
          <span className="font-mono-num text-[11px] font-semibold text-champagne-700 dark:text-champagne-300 shrink-0">
            {numMatch[1]}.
          </span>
          <p className="min-w-0 flex-1">{renderInlineBold(numMatch[2])}</p>
        </div>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineBold(trimmed)}
      </p>
    );
  });

  return <div className="space-y-1">{blocks}</div>;
}

/**
 * Floating MOIN AI Assistant for Owners & Managers.
 * Reads live React Query workspace metrics (events, balances, recipes, low stock)
 * and formats responses cleanly with headings, bullets, and 1-click plain-text copy.
 */
export function MoinAssistantWidget() {
  const { profile, settings, isOwner } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'Salam! I am **Intezaam**, your event & catering assistant. Ask me to plan menus, fix dish spellings, draft client WhatsApp messages (English, Telugu, Hindi, Urdu), check low stock, or advise on pricing.',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
    enabled: open,
  });
  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes'],
    queryFn: fetchRecipes,
    enabled: open,
  });
  const { data: menus = [] } = useQuery({
    queryKey: ['menus'],
    queryFn: fetchMenus,
    enabled: open,
  });
  const { data: inventory = [] } = useQuery({
    queryKey: ['inventory_items'],
    queryFn: fetchInventoryItems,
    enabled: open,
  });

  const symbol = settings?.currency_symbol ?? '₹';
  const code = settings?.currency_code ?? 'INR';

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard.writeText(stripMarkdownForCopy(text));
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  };

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || sending) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const activeEvents = events.filter((e) => e.booking_status !== 'cancelled');
      const upcoming = activeEvents.filter((e) => e.booking_status !== 'completed');
      const pendingBalance = isOwner
        ? activeEvents.reduce(
            (sum, e) => sum + Math.max(Number(e.net_selling_total) - Number(e.amount_collected), 0),
            0
          )
        : 0;
      const lowStock = inventory.filter(
        (i) => Number(i.current_stock) <= Number(i.min_stock_threshold)
      );

      const text = await invokeAiAssistant({
        action: 'ask_copilot',
        copilotQuestion: q,
        copilotContext: {
          businessName: settings?.business_name || 'MOIN EVENTS',
          userRole: profile?.role || 'owner',
          upcomingEventsCount: upcoming.length,
          pendingBalanceTotal: isOwner ? formatCurrency(pendingBalance, symbol, code) : 'Restricted',
          recipesCount: recipes.length,
          menusCount: menus.length,
          lowStockCount: lowStock.length,
          lowStockNames: lowStock.map((i) => getProperIngredientName(i.name)),
          sampleRecipes: recipes.map((r) => `${r.name} (${r.category})`),
        },
      });
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'ai', text }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'ai',
          text:
            err instanceof Error
              ? `Could not reach Gemini AI right now: ${err.message}`
              : 'Could not reach Gemini AI right now. Check your Supabase ai-assistant function logs.',
        },
      ]);
    } finally {
      setSending(false);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-[80] flex flex-col items-end gap-2.5">
      {open && (
        <div className="flex h-[500px] max-h-[78dvh] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-champagne-400/40 bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl animate-me-fade-up">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-champagne-400/25 bg-[#111110] px-4 py-3 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-champagne-400/20 text-champagne-300">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-semibold text-white">
                  Intezaam
                </p>
                <p className="text-[10px] text-champagne-300/90">Smart Event Arrangements</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close Intezaam"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'user' ? (
                  <div className="max-w-[85%] rounded-2xl bg-[#1c1917] px-3.5 py-2 text-[#faf8f4] dark:bg-champagne-400 dark:text-[#111110] leading-relaxed">
                    {m.text}
                  </div>
                ) : (
                  <div className="group relative max-w-[92%] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[var(--text-primary)]">
                    <FormattedAiText text={m.text} />
                    {m.id !== 'welcome' && (
                      <div className="mt-2 flex justify-end border-t border-[var(--border-subtle)]/70 pt-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.id, m.text)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy Clean Text
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-[11px] text-[var(--text-muted)]">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Starter Chips */}
          {messages.length <= 2 && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] px-3 py-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void ask(prompt)}
                  className="shrink-0 rounded-full border border-champagne-300/60 dark:border-champagne-800 bg-champagne-50/70 dark:bg-champagne-950/30 px-2.5 py-1 text-[10px] font-medium text-champagne-800 dark:text-champagne-200 hover:border-champagne-500 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Intezaam..."
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-champagne-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1c1917] text-champagne-200 hover:bg-[#2f2a26] disabled:opacity-40 dark:bg-champagne-400 dark:text-[#111110] cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 items-center gap-2 rounded-full border border-champagne-400/50 bg-[#111110] px-4 text-xs font-semibold text-champagne-200 shadow-2xl transition-transform hover:scale-105 cursor-pointer"
        aria-label="Open Intezaam"
      >
        <Sparkles className="h-4 w-4 text-champagne-300" />
        <span className="hidden sm:inline">Intezaam</span>
      </button>
    </div>
  );
}
