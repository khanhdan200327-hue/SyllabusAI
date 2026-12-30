import {
  Headphones,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { extractFriendlyError } from '../lib/format.ts';
import {
  sendSupportChatMessage,
  type SupportChatMessagePayload,
} from '../services/apiClient.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

interface SupportChatbotProps {
  currentTabLabel: string;
  userName?: string;
}

const QUICK_QUESTIONS = [
  'Cách tạo đề cương từ file Word/PDF?',
  'Làm sao nạp biểu mẫu Word có sẵn?',
  'Tải ảnh slide nền và đổi logo ở đâu?',
  'Cách đối chiếu trích dẫn [Nguồn #]?',
  'Ý nghĩa 3 vai trò phân quyền?',
];

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-900/10 px-1 py-0.5 font-mono text-[11.5px] dark:bg-white/15"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        const numberedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="mt-0.5 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-[#0F9D81]/18 px-1 text-[10.5px] font-bold text-[#0B735F] dark:bg-emerald-400/20 dark:text-emerald-200">
                {numberedMatch[1]}
              </span>
              <span className="flex-1">{renderInlineFormatting(numberedMatch[2])}</span>
            </div>
          );
        }
        const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F9D81] dark:bg-emerald-300" />
              <span className="flex-1">{renderInlineFormatting(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

function makeWelcomeMessage(userName?: string): ChatMessage {
  const greeting = userName ? `Chào ${userName}!` : 'Xin chào!';
  return {
    id: 'welcome',
    role: 'assistant',
    content: `${greeting} Mình là trợ lý chăm sóc khách hàng của **DocuFlow Enterprise**.\n\nBạn có thắc mắc gì về cách tạo đề cương, nạp file Word mẫu, đối chiếu trích dẫn, phân quyền hay đổi logo/slide sảnh thì cứ hỏi mình nhé!`,
  };
}

export function SupportChatbot({ currentTabLabel, userName }: SupportChatbotProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    makeWelcomeMessage(userName),
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending, open]);

  const handleReset = () => {
    setMessages([makeWelcomeMessage(userName)]);
    setInput('');
  };

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    };

    const historyPayload: SupportChatMessagePayload[] = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await sendSupportChatMessage({
        message: question,
        history: historyPayload,
        currentTab: currentTabLabel,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: extractFriendlyError(err),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const showQuickQuestions = messages.length <= 1 && !sending;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {/* Chat Drawer */}
      {open && (
        <section
          aria-label="Hộp thoại chăm sóc khách hàng DocuFlow"
          className="df-glass flex h-[540px] max-h-[calc(100svh-6rem)] w-[calc(100vw-2.25rem)] flex-col overflow-hidden rounded-2xl border shadow-[0_24px_64px_rgba(0,0,0,0.45)] sm:w-[392px]"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/10 bg-[#0F9D81]/92 px-4 py-3 text-white dark:border-white/12 dark:bg-[#0D8A72]/90">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/18 backdrop-blur-xs">
                <Headphones className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="truncate font-display text-sm font-bold">
                  Hỗ trợ DocuFlow
                </div>
                <div className="truncate text-[11px] text-white/85">
                  Đang mở: {currentTabLabel}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Bắt đầu lại cuộc trò chuyện"
                aria-label="Bắt đầu lại cuộc trò chuyện"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/16 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Thu gọn hộp thoại hỗ trợ"
                aria-label="Thu gọn hộp thoại hỗ trợ"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/16 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 text-[13px]"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                      isUser
                        ? 'rounded-br-md bg-[#0F9D81] text-white'
                        : msg.isError
                          ? 'rounded-bl-md border border-red-500/35 bg-red-500/15 text-red-900 dark:text-rose-100'
                          : 'rounded-bl-md border border-slate-900/10 bg-white/82 text-slate-800 dark:border-white/14 dark:bg-slate-900/72 dark:text-slate-100'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <FormattedReply text={msg.content} />
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-900/10 bg-white/82 px-3.5 py-2.5 text-xs text-slate-600 dark:border-white/14 dark:bg-slate-900/72 dark:text-slate-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F9D81]" />
                  <span>Đang soạn hướng dẫn...</span>
                </div>
              </div>
            )}

            {showQuickQuestions && (
              <div className="pt-1 space-y-2">
                <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Câu hỏi thường gặp:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="rounded-xl border border-[#0F9D81]/30 bg-white/70 px-2.5 py-1.5 text-left text-[11.5px] font-medium text-[#0B735F] transition-colors hover:bg-[#0F9D81] hover:text-white dark:border-emerald-300/25 dark:bg-white/8 dark:text-emerald-200 dark:hover:bg-[#0F9D81] dark:hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="shrink-0 border-t border-slate-900/10 bg-white/55 p-3 dark:border-white/12 dark:bg-slate-950/45"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi cần hướng dẫn..."
                maxLength={2000}
                className="max-h-24 min-h-[38px] flex-1 resize-none rounded-xl border border-slate-900/15 bg-white/85 px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#0F9D81] focus:outline-none dark:border-white/18 dark:bg-slate-900/75 dark:text-white dark:placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Gửi câu hỏi"
                className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#0F9D81] text-white shadow-sm transition-colors hover:bg-[#0D8A72] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10.5px] text-slate-500 dark:text-slate-400">
              Enter để gửi · Shift + Enter xuống dòng
            </p>
          </form>
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Đóng trợ lý hỗ trợ DocuFlow' : 'Mở trợ lý hỗ trợ DocuFlow'}
        className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#0F9D81] px-4 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(15,157,129,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#0D8A72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {open ? (
          <>
            <X className="h-5 w-5" />
            <span className="hidden sm:inline">Đóng hỗ trợ</span>
          </>
        ) : (
          <>
            <MessageCircle className="h-5 w-5" />
            <span className="hidden sm:inline">Hỗ trợ</span>
          </>
        )}
      </button>
    </div>
  );
}
