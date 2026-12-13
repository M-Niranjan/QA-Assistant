import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ChatMessage, Conversation, ToolActivityEntry } from '@/types/hardware';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  demoToolActivity: ToolActivityEntry[];
  createConversation: (initialTitle?: string) => string;
  setActiveConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  clearAllConversations: () => void;
  addMessage: (conversationId: string, message: ChatMessage) => void;
  updateMessage: (
    conversationId: string,
    messageId: string,
    updater: (msg: ChatMessage) => ChatMessage,
  ) => void;
  removeMessagesAfter: (conversationId: string, messageId: string) => void;
  setConversations: (conversations: Conversation[]) => void;
  pushDemoActivity: (entries: ToolActivityEntry[]) => void;
  clearDemoActivity: () => void;
}

const makeId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,
      demoToolActivity: [],
      createConversation: (initialTitle = 'New Hardware Session') => {
        const id = makeId();
        const now = new Date().toISOString();
        const conv: Conversation = {
          id,
          title: initialTitle,
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        set((state) => ({
          conversations: [conv, ...state.conversations],
          activeConversationId: id,
        }));
        return id;
      },
      setActiveConversation: (id) => set({ activeConversationId: id }),
      renameConversation: (id, title) =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, title: title.trim() || c.title, updatedAt: new Date().toISOString() } : c,
          ),
        })),
      deleteConversation: (id) => {
        const remaining = get().conversations.filter((c) => c.id !== id);
        set({
          conversations: remaining,
          activeConversationId:
            get().activeConversationId === id ? (remaining[0]?.id ?? null) : get().activeConversationId,
        });
      },
      clearAllConversations: () => set({ conversations: [], activeConversationId: null }),
      addMessage: (conversationId, message) =>
        set((state) => ({
          conversations: state.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            const shouldAutoTitle =
              c.messages.length === 0 && message.role === 'user' && c.title === 'New Hardware Session';
            return {
              ...c,
              title: shouldAutoTitle
                ? message.content.slice(0, 48) + (message.content.length > 48 ? '...' : '')
                : c.title,
              updatedAt: new Date().toISOString(),
              messages: [...c.messages, message],
            };
          }),
        })),
      updateMessage: (conversationId, messageId, updater) =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: c.messages.map((m) => (m.id === messageId ? updater(m) : m)),
                }
              : c,
          ),
        })),
      removeMessagesAfter: (conversationId, messageId) =>
        set((state) => ({
          conversations: state.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            const idx = c.messages.findIndex((m) => m.id === messageId);
            if (idx === -1) return c;
            return {
              ...c,
              updatedAt: new Date().toISOString(),
              messages: c.messages.slice(0, idx + 1),
            };
          }),
        })),
      setConversations: (conversations) =>
        set({
          conversations,
          activeConversationId: conversations[0]?.id ?? null,
        }),
      pushDemoActivity: (entries) =>
        set((state) => ({
          demoToolActivity: [...entries, ...state.demoToolActivity].slice(0, 100),
        })),
      clearDemoActivity: () => set({ demoToolActivity: [] }),
    }),
    {
      name: 'hardwareiq-chat-history',
      partialize: (state) => ({
        conversations: state.conversations,
        activeConversationId: state.activeConversationId,
      }),
    },
  ),
);
