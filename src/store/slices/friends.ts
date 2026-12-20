import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface FriendsState {
  data: Types.MyFriend[];
}

const initialState: FriendsState = {
  data: [],
};

export const friendsSlice = createSlice({
  name: 'friends',
  initialState,
  reducers: {
    setFriends: (state, action: PayloadAction<Types.MyFriend[]>) => {
      state.data = action.payload;
    },
    addFriends: (state, action: PayloadAction<{ data: Types.MyFriend }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.userId}`));
      state.data = state.data.filter((f) => !add.has(`${f.userId}`)).concat(action.payload.map((i) => i.data));
    },
    updateFriends: (state, action: PayloadAction<{ targetId: string; update: Types.MyFriendUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MyFriend[]>((friends, i) => friends.map((f) => (f.userId === i.targetId ? applyEntityUpdate(f, i.update) : f)), state.data);
    },
    removeFriends: (state, action: PayloadAction<{ targetId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.targetId}`));
      state.data = state.data.filter((f) => !remove.has(`${f.userId}`));
    },
    clearFriends: (state) => {
      state.data = [];
    },
  },
});

export const { setFriends, addFriends, updateFriends, removeFriends, clearFriends } = friendsSlice.actions;

export default friendsSlice.reducer;
