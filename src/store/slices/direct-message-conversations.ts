import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

// As many as Main Service sends.
const MAX_CONVERSATIONS = 100;

interface DirectMessageConversationsState {
  data: Types.MyDirectMessageConversation[];
}

const initialState: DirectMessageConversationsState = {
  data: [],
};

export const directMessageConversationsSlice = createSlice({
  name: 'directMessageConversations',
  initialState,
  reducers: {
    setDirectMessageConversations: (state, action: PayloadAction<Types.MyDirectMessageConversation[]>) => {
      state.data = action.payload;
    },
    // The newest first, as Main Service sends them.
    addDirectMessageConversations: (state, action: PayloadAction<{ data: Types.MyDirectMessageConversation }[]>) => {
      const conversations = new Map(state.data.map((conversation) => [conversation.target.userId, conversation]));

      for (const { data } of action.payload) {
        const lastMessageAt = Math.max(data.lastMessageAt, conversations.get(data.target.userId)?.lastMessageAt ?? 0);
        conversations.set(data.target.userId, { ...data, lastMessageAt });
      }

      state.data = [...conversations.values()].sort((a, b) => b.lastMessageAt - a.lastMessageAt).slice(0, MAX_CONVERSATIONS);
    },
  },
});

export const { setDirectMessageConversations, addDirectMessageConversations } = directMessageConversationsSlice.actions;

export default directMessageConversationsSlice.reducer;
