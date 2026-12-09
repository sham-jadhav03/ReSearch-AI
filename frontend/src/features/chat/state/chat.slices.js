import { createSlice } from "@reduxjs/toolkit";

const chatSlice = createSlice({
  name: "chat",
  initialState: {
    chats: {},
    currentChatId: null,
    isLoadingChats: false,
    loadingChatId: null,
    deletingChatId: null,
    error: null,
  },
  reducers: {
    createNewChat: (state, action) => {
      const { chatId, title } = action.payload;
      state.chats[chatId] = {
        id: chatId,
        title,
        messages: [],
        messagesLoaded: true,
        lastUpdated: new Date().toISOString(),
      };
    },
    addNewMessage: (state, action) => {
      const { chatId, id, content, role, citations, hasCitations, parts } = action.payload;
    
      const chat = state.chats[chatId];
      if (!chat || (id && chat.messages.some((message) => message.id === id))) return;
      chat.messages.push({
        id,
        content,
        role,
        citations: citations || [],
        hasCitations: hasCitations || false,
        parts: parts || [],
      });
    },
    addMessages: (state, action) => {
      const { chatId, messages } = action.payload;
      if (!state.chats[chatId]) {
        state.chats[chatId] = {
          id: chatId,
          title: "New Chat",
          messages: [],
          messagesLoaded: false,
          lastUpdated: new Date().toISOString(),
        };
      };
      const chat = state.chats[chatId];
      const returnedIds = new Set(messages.map((message) => message.id));
      const recent = chat.messages.filter((message) => message.id && !returnedIds.has(message.id));
      chat.messages = [...messages, ...recent];
      chat.messagesLoaded = true;
    },
    deleteChat: (state, action) => {
      const { chatId } = action.payload;
      delete state.chats[chatId];

      if (state.currentChatId === chatId) {
        state.currentChatId = null;
      }
    },
    setChats: (state, action) => {
      state.chats = { ...action.payload, ...state.chats };
    },
    setCurrentChatId: (state, action) => {
      state.currentChatId = action.payload;
    },
    setChatsLoading: (state, action) => {
      state.isLoadingChats = action.payload;
    },
    setLoadingChatId: (state, action) => {
      state.loadingChatId = action.payload;
    },
    setDeletingChatId: (state, action) => {
      state.deletingChatId = action.payload;
    },
    /**
     * Sets the error state. Pass `null` to clear the error banner.
     */
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const {
  setChats,
  setCurrentChatId,
  setChatsLoading,
  setLoadingChatId,
  setDeletingChatId,
  setError,
  createNewChat,
  addMessages,
  addNewMessage,
  deleteChat,
} = chatSlice.actions;
export default chatSlice.reducer;
