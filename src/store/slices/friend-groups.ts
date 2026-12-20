import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface FriendGroupsState {
  data: Types.MyFriendGroup[];
}

const initialState: FriendGroupsState = {
  data: [],
};

export const friendGroupsSlice = createSlice({
  name: 'friendGroups',
  initialState,
  reducers: {
    setFriendGroups: (state, action: PayloadAction<Types.MyFriendGroup[]>) => {
      state.data = action.payload;
    },
    addFriendGroups: (state, action: PayloadAction<{ data: Types.MyFriendGroup }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.friendGroupId}`));
      state.data = state.data.filter((fg) => !add.has(`${fg.friendGroupId}`)).concat(action.payload.map((i) => i.data));
    },
    updateFriendGroups: (state, action: PayloadAction<{ friendGroupId: string; update: Types.MyFriendGroupUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MyFriendGroup[]>(
        (friendGroups, i) => friendGroups.map((fg) => (fg.friendGroupId === i.friendGroupId ? applyEntityUpdate(fg, i.update) : fg)),
        state.data,
      );
    },
    removeFriendGroups: (state, action: PayloadAction<{ friendGroupId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.friendGroupId}`));
      state.data = state.data.filter((fg) => !remove.has(`${fg.friendGroupId}`));
    },
    clearFriendGroups: (state) => {
      state.data = [];
    },
  },
});

export const { setFriendGroups, addFriendGroups, updateFriendGroups, removeFriendGroups, clearFriendGroups } = friendGroupsSlice.actions;

export default friendGroupsSlice.reducer;
