import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AnimatePresence, motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FlaskConical,
  History,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DemoModeBanner, LiveBackendUnavailableCard } from '@/components/LiveConnectionBanner';
import { useAuth } from '@/hooks/useAuth';
import { useBackendHealth } from '@/hooks/useHardwareData';
import { useVisualViewport } from '@/hooks/useVisualViewport';
import { useAppStore } from '@/stores/useAppStore';
import { useChatStore } from '@/stores/useChatStore';
import { runDemoAssistantTurn } from '@/services/demoEngine';
import { liveApi } from '@/services/liveApi';
import { firebaseClient } from '@/services/firebaseClient';
import { ChatMessage, Conversation, ToolActivityEntry } from '@/types/hardware';
import { cn, formatRelativeTime } from '@/utils/format';

const SUGGESTED_PROMPTS = [
  'How much RAM do I have?',
  'Can I upgrade my RAM?',
  'How many CPU cores does my laptop have?',
  'Is my SSD NVMe?',
  'Which graphics card am I using?',
  'How healthy is my battery?',
  'And what about the GPU?',
];

const mkId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function ToolEvidenceAccordion({ entries }: { entries: ToolActivityEntry[] }) {
  const [open, setOpen] = useState(false);
  if (!entries || entries.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-border bg-secondary/50 text-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-left font-medium text-muted-foreground hover:text-foreground"
      >
        <span className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Tool Evidence ({entries.length} call{entries.length > 1 ? 's' : ''})
          </span>
        </span>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {open && (
        <div className="space-y-2 border-t border-border p-2.5 sm:p-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border border-border bg-card p-2.5 text-[11px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <code className="break-all font-mono font-semibold text-primary">
                  {entry.toolName}
                </code>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      entry.status === 'success'
                        ? 'success'
                        : entry.status === 'blocked'
                          ? 'destructive'
                          : 'warning'
                    }
                  >
                    {entry.status}
                  </Badge>
                  <span className="text-muted-foreground">{entry.durationMs}ms</span>
                </div>
              </div>
              <div className="mt-1 break-words text-muted-foreground">
                Source: <span className="font-mono">{entry.approvedCommand}</span> ({entry.dataSource})
              </div>
              <div className="mt-1 break-words text-muted-foreground">
                {entry.sanitizedResultSummary}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ConversationListProps {
  conversations: Conversation[];
  activeId?: string;
  isGenerating: boolean;
  editingConvId: string | null;
  editingTitle: string;
  onSetEditingConvId: (id: string | null) => void;
  onSetEditingTitle: (title: string) => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

function ConversationList({
  conversations,
  activeId,
  isGenerating,
  editingConvId,
  editingTitle,
  onSetEditingConvId,
  onSetEditingTitle,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: ConversationListProps) {
  return (
    <>
      <div className="border-b border-border p-3">
        <Button
          className="min-h-[44px] w-full justify-start"
          size="sm"
          onClick={onCreate}
          disabled={isGenerating}
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Conversation
        </Button>
      </div>

      <div className="scroll-touch flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {conversations.map((conv) => {
          const isActive = conv.id === activeId;
          return (
            <div
              key={conv.id}
              className={cn(
                'group flex min-h-[44px] items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-colors',
                isActive
                  ? 'bg-primary/12 text-foreground'
                  : 'text-muted-foreground hover:bg-hoverSurface hover:text-foreground',
              )}
            >
              {editingConvId === conv.id ? (
                <Input
                  value={editingTitle}
                  onChange={(e) => onSetEditingTitle(e.target.value)}
                  onBlur={() => {
                    onRename(conv.id, editingTitle);
                    onSetEditingConvId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onRename(conv.id, editingTitle);
                      onSetEditingConvId(null);
                    }
                  }}
                  autoFocus
                  className="h-9 text-xs"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect(conv.id)}
                  className="min-h-[40px] min-w-0 flex-1 text-left"
                >
                  <div className="truncate font-medium">{conv.title}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {conv.messages.length} msgs · {formatRelativeTime(conv.updatedAt)}
                  </div>
                </button>
              )}

              <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                <button
                  type="button"
                  aria-label="Rename conversation"
                  onClick={() => {
                    onSetEditingConvId(conv.id);
                    onSetEditingTitle(conv.title);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-hoverSurface"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Delete conversation"
                  onClick={() => onDelete(conv.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-destructive hover:bg-destructive/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function AssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const liveApiUrl = useAppStore((s) => s.liveApiUrl);
  const localApiKey = useAppStore((s) => s.localApiKey);
  const selectedModel = useAppStore((s) => s.selectedModel);
  const cloudSyncEnabled = useAppStore((s) => s.cloudSyncEnabled);
  const { user } = useAuth();
  const healthQuery = useBackendHealth();
  const { height: vvHeight, keyboardOpen } = useVisualViewport();

  const {
    conversations,
    activeConversationId,
    createConversation,
    setActiveConversation,
    renameConversation,
    deleteConversation,
    addMessage,
    updateMessage,
    removeMessagesAfter,
    pushDemoActivity,
  } = useChatStore();

  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [livePhase, setLivePhase] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollParentRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null,
    [conversations, activeConversationId],
  );

  useEffect(() => {
    if (conversations.length === 0) {
      createConversation('New Hardware Session');
    } else if (!activeConversationId) {
      setActiveConversation(conversations[0].id);
    }
  }, [conversations, activeConversationId, createConversation, setActiveConversation]);

  const messages = activeConversation?.messages ?? [];

  const rowVirtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 180,
    overscan: 6,
  });

  useEffect(() => {
    if (messages.length > 0) {
      rowVirtualizer.scrollToIndex(messages.length - 1, { align: 'end' });
    }
  }, [messages.length, messages[messages.length - 1]?.content?.length, keyboardOpen]);

  const sendPrompt = async (promptText: string, existingConvId?: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isGenerating) return;

    const convId = existingConvId ?? activeConversation?.id ?? createConversation();
    const convBefore = useChatStore
      .getState()
      .conversations.find((c) => c.id === convId);
    const history = (convBefore?.messages ?? []).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: ChatMessage = {
      id: mkId(),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      mode,
    };

    const assistantMsgId = mkId();
    const resolvedDisplayModel =
      mode === 'demo'
        ? 'Demo Deterministic Tool Engine'
        : selectedModel === 'auto'
          ? healthQuery.data?.aiProvider === 'gemini'
            ? healthQuery.data.gemini?.defaultModel ?? 'gemini-3.5-flash-lite'
            : healthQuery.data?.ollama?.defaultModel ?? 'qwen2.5:7b-instruct'
          : selectedModel;

    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      mode,
      model: resolvedDisplayModel,
      toolActivity: [],
      isStreaming: true,
    };

    addMessage(convId, userMsg);
    addMessage(convId, placeholderAssistant);
    setInput('');
    setIsGenerating(true);
    setLivePhase(mode === 'demo' ? 'Executing demo tools...' : 'Selecting hardware tools...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (mode === 'demo') {
        const result = runDemoAssistantTurn(trimmed, history);
        pushDemoActivity(result.toolActivity);

        updateMessage(convId, assistantMsgId, (m) => ({
          ...m,
          toolActivity: result.toolActivity,
        }));

        const chunks = result.answer.match(/.{1,36}/gs) ?? [result.answer];
        let accumulated = '';
        for (const chunk of chunks) {
          if (controller.signal.aborted) break;
          accumulated += chunk;
          const snapshot = accumulated;
          updateMessage(convId, assistantMsgId, (m) => ({
            ...m,
            content: snapshot,
          }));
          await new Promise((r) => setTimeout(r, 12));
        }

        updateMessage(convId, assistantMsgId, (m) => ({
          ...m,
          isStreaming: false,
        }));
      } else {
        await liveApi.streamChat(
          { baseUrl: liveApiUrl, apiKey: localApiKey },
          {
            message: trimmed,
            history,
            model: selectedModel,
          },
          {
            signal: controller.signal,
            onStatus: (st) => {
              setLivePhase(
                st.phase === 'analyzing'
                  ? `Inspecting hardware with ${st.model}...`
                  : `Synthesizing evidence with ${st.model}...`,
              );
            },
            onToolStart: (t) => {
              setLivePhase(`Running approved tool: ${t.toolName}...`);
            },
            onToolResult: (entry) => {
              updateMessage(convId, assistantMsgId, (m) => ({
                ...m,
                toolActivity: [...(m.toolActivity ?? []), entry],
              }));
            },
            onToken: (token) => {
              updateMessage(convId, assistantMsgId, (m) => ({
                ...m,
                content: m.content + token,
              }));
            },
            onDone: (doneData) => {
              updateMessage(convId, assistantMsgId, (m) => ({
                ...m,
                content: m.content || doneData.answer,
                model: doneData.model,
                toolActivity:
                  doneData.toolActivity?.length > 0
                    ? doneData.toolActivity
                    : m.toolActivity,
                isStreaming: false,
              }));
            },
            onError: (err) => {
              updateMessage(convId, assistantMsgId, (m) => ({
                ...m,
                error: err.message,
                isStreaming: false,
              }));
            },
          },
        );

        updateMessage(convId, assistantMsgId, (m) => ({
          ...m,
          isStreaming: false,
        }));
      }

      if (cloudSyncEnabled && user) {
        const updatedConv = useChatStore
          .getState()
          .conversations.find((c) => c.id === convId);
        if (updatedConv) {
          firebaseClient.syncConversation(user.uid, updatedConv).catch(() => undefined);
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        const errMsg =
          err instanceof Error
            ? err.message
            : 'Unable to complete AI hardware response.';
        updateMessage(convId, assistantMsgId, (m) => ({
          ...m,
          error: errMsg,
          isStreaming: false,
        }));
      } else {
        updateMessage(convId, assistantMsgId, (m) => ({
          ...m,
          isStreaming: false,
        }));
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
      setLivePhase('');
    }
  };

  useEffect(() => {
    const q = searchParams.get('q');
    if (q && activeConversation && !isGenerating) {
      setSearchParams({}, { replace: true });
      void sendPrompt(q, activeConversation.id);
    }
  }, [searchParams, activeConversation?.id]);

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleRegenerate = async (assistantMessage: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessage.id);
    if (idx <= 0) return;
    const prevUser = [...activeConversation.messages.slice(0, idx)]
      .reverse()
      .find((m) => m.role === 'user');
    if (!prevUser) return;

    const prevMsgBeforeUser = activeConversation.messages[idx - 2];
    if (prevMsgBeforeUser) {
      removeMessagesAfter(activeConversation.id, prevMsgBeforeUser.id);
    } else {
      useChatStore.setState((state) => ({
        conversations: state.conversations.map((c) =>
          c.id === activeConversation.id ? { ...c, messages: [] } : c,
        ),
      }));
    }
    await sendPrompt(prevUser.content, activeConversation.id);
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Adjust container height gracefully when Android soft keyboard resizes VisualViewport
  const mobileKeyboardStyle =
    keyboardOpen && vvHeight ? { height: `${Math.max(260, vvHeight - 56)}px` } : undefined;

  return (
    <div style={mobileKeyboardStyle} className="flex h-full overflow-hidden">
      {/* Desktop Conversation History Panel */}
      <aside
        style={{ backgroundColor: 'var(--surface-sidebar)' }}
        className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] md:flex"
      >
        <ConversationList
          conversations={conversations}
          activeId={activeConversation?.id}
          isGenerating={isGenerating}
          editingConvId={editingConvId}
          editingTitle={editingTitle}
          onSetEditingConvId={setEditingConvId}
          onSetEditingTitle={setEditingTitle}
          onSelect={setActiveConversation}
          onCreate={() => createConversation('New Hardware Session')}
          onRename={renameConversation}
          onDelete={deleteConversation}
        />
      </aside>

      {/* Solid Opaque Mobile Conversation History Drawer */}
      <AnimatePresence>
        {mobileHistoryOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Conversation History"
            className="fixed inset-0 z-50 flex md:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => setMobileHistoryOpen(false)}
              className="fixed inset-0 bg-black/65"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 460, damping: 38 }}
              style={{ backgroundColor: 'var(--surface-sidebar)' }}
              className="safe-pt safe-pb relative z-10 flex h-full w-[288px] max-w-[85vw] flex-col rounded-r-xl border-r border-[var(--border-subtle)] bg-[var(--surface-sidebar)] shadow-2xl"
            >
              <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-sidebar)] px-4">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  Chat History
                </span>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  aria-label="Close chat history"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ConversationList
                conversations={conversations}
                activeId={activeConversation?.id}
                isGenerating={isGenerating}
                editingConvId={editingConvId}
                editingTitle={editingTitle}
                onSetEditingConvId={setEditingConvId}
                onSetEditingTitle={setEditingTitle}
                onSelect={(id) => {
                  setActiveConversation(id);
                  setMobileHistoryOpen(false);
                }}
                onCreate={() => {
                  createConversation('New Hardware Session');
                  setMobileHistoryOpen(false);
                }}
                onRename={renameConversation}
                onDelete={deleteConversation}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile Chat Sub-Bar */}
        <div
          style={{ backgroundColor: 'var(--surface-header)' }}
          className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-header)] px-3 md:hidden"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileHistoryOpen(true)}
            className="min-h-[38px] gap-1.5 px-2.5 text-xs"
          >
            <History className="h-3.5 w-3.5 text-primary" />
            <span className="max-w-[140px] truncate">
              {activeConversation?.title || 'Conversations'}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isGenerating}
            onClick={() => createConversation('New Hardware Session')}
            className="min-h-[38px] gap-1.5 px-2.5 text-xs"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Chat
          </Button>
        </div>

        {/* Scrollable Message Area */}
        <div
          ref={scrollParentRef}
          className="scroll-touch min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5"
        >
          <div className="mx-auto max-w-3xl">
            {mode === 'demo' && <DemoModeBanner />}
            {mode === 'live' && healthQuery.isError && (
              <div className="mb-4">
                <LiveBackendUnavailableCard
                  error={healthQuery.error}
                  onRetry={() => healthQuery.refetch()}
                />
              </div>
            )}
            {mode === 'live' &&
              healthQuery.isSuccess &&
              !(healthQuery.data.aiReady ?? (healthQuery.data.ollama.available || healthQuery.data.gemini?.available)) && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-foreground">
                      Local Backend Connected · Ollama Service Offline
                    </div>
                    <p className="text-muted-foreground">
                      Hardware inspection APIs are live, but Ollama was not detected at{' '}
                      <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px]">
                        {healthQuery.data.ollama.baseUrl}
                      </code>
                      . Start Ollama and pull a Qwen model (<code>ollama pull qwen2.5:7b-instruct</code>)
                      for Live AI chat, or use Demo Mode.
                    </p>
                  </div>
                  <Button size="sm" className="min-h-[40px]" onClick={() => setMode('demo')}>
                    <FlaskConical className="h-3.5 w-3.5" />
                    Switch to Demo Mode
                  </Button>
                </div>
              )}

            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center sm:py-10">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold sm:text-lg">AI Hardware Assistant</h2>
                <p className="mt-1 max-w-md px-2 text-xs text-muted-foreground">
                  Ask natural-language questions about CPU, RAM slots, upgradeability, NVMe
                  storage, GPU, battery health, or thermals. Every answer is backed by verified
                  read-only tool execution.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((q) => (
                    <Button
                      key={q}
                      variant="outline"
                      size="sm"
                      className="min-h-[40px] px-3 text-xs"
                      onClick={() => sendPrompt(q)}
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const msg = messages[virtualRow.index];
                  const isUser = msg.role === 'user';

                  return (
                    <div
                      key={msg.id}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                      className="pb-4 sm:pb-5"
                    >
                      <div className={cn('flex gap-2 sm:gap-3', isUser ? 'justify-end' : 'justify-start')}>
                        {!isUser && (
                          <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary sm:flex">
                            <Bot className="h-4 w-4" />
                          </div>
                        )}

                        <div
                          className={cn(
                            'min-w-0 max-w-[94%] rounded-2xl px-3.5 py-2.5 text-sm sm:max-w-[84%] sm:px-4 sm:py-3',
                            isUser
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'border border-border bg-card text-card-foreground shadow-sm',
                          )}
                        >
                          {!isUser && (
                            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="font-medium text-foreground">HardwareIQ AI</span>
                              {msg.mode === 'demo' ? (
                                <Badge variant="info">Demo Mode</Badge>
                              ) : (
                                <Badge variant="success">Live Tooling</Badge>
                              )}
                              {msg.model && (
                                <span className="max-w-[160px] truncate font-mono">
                                  {msg.model}
                                </span>
                              )}
                            </div>
                          )}

                          {msg.error ? (
                            <div className="space-y-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                              <div className="flex items-center gap-1.5 font-medium">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                Error during inspection
                              </div>
                              <p className="break-words">{msg.error}</p>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="min-h-[40px]"
                                  onClick={() => handleRegenerate(msg)}
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  Retry
                                </Button>
                                {mode === 'live' && (
                                  <Button
                                    size="sm"
                                    className="min-h-[40px]"
                                    onClick={() => setMode('demo')}
                                  >
                                    <FlaskConical className="h-3.5 w-3.5" />
                                    Switch to Demo Mode
                                  </Button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div
                              className={cn(
                                'prose prose-sm max-w-none break-words dark:prose-invert prose-pre:max-w-full prose-pre:overflow-x-auto prose-pre:rounded-xl prose-pre:border prose-pre:border-border prose-pre:bg-secondary/70 prose-code:break-words',
                                isUser && 'text-primary-foreground prose-headings:text-primary-foreground',
                              )}
                            >
                              {msg.content ? (
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {msg.content}
                                </ReactMarkdown>
                              ) : (
                                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                                  <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                                  {livePhase || 'Inspecting hardware...'}
                                </span>
                              )}
                            </div>
                          )}

                          {!isUser && msg.toolActivity && msg.toolActivity.length > 0 && (
                            <ToolEvidenceAccordion entries={msg.toolActivity} />
                          )}

                          {!isUser && !msg.isStreaming && msg.content && (
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(msg.id, msg.content)}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 hover:bg-hoverSurface hover:text-foreground"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  {copiedId === msg.id ? 'Copied' : 'Copy'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRegenerate(msg)}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 hover:bg-hoverSurface hover:text-foreground"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  Regenerate
                                </button>
                              </div>
                              <span>{formatRelativeTime(msg.createdAt)}</span>
                            </div>
                          )}
                        </div>

                        {isUser && (
                          <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground sm:flex">
                            <User className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Fixed Bottom Composer with Android Safe Area */}
        <div
          style={{ backgroundColor: 'var(--surface-header)' }}
          className="safe-pb shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-header)] px-3 pt-2.5 sm:px-4 sm:pt-3"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="mx-auto flex max-w-3xl items-center gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'demo'
                  ? 'Ask about Demo Linux laptop...'
                  : 'Ask about your Linux hardware...'
              }
              disabled={isGenerating}
              className="h-11 min-h-[44px] flex-1 text-sm"
            />
            {isGenerating ? (
              <Button
                type="button"
                variant="destructive"
                onClick={handleStop}
                className="h-11 min-h-[44px] shrink-0 px-3.5 sm:px-4"
              >
                <Square className="h-4 w-4" />
                <span className="hidden sm:inline">Stop</span>
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!input.trim()}
                className="h-11 min-h-[44px] shrink-0 px-3.5 sm:px-4"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
