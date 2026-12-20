import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface FriendApplicationsState {
  data: Types.FriendApplication[];
}

const initialState: FriendApplicationsState = {
  data: [],
};

export const friendApplicationsSlice = createSlice({
  name: 'friendApplications',
  initialState,
  reducers: {
    setFriendApplications: (state, action: PayloadAction<Types.FriendApplication[]>) => {
      state.data = action.payload;
    },
    addFriendApplications: (state, action: PayloadAction<{ data: Types.FriendApplication }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.sender.userId}`));
      state.data = state.data.filter((fa) => !add.has(`${fa.sender.userId}`)).concat(action.payload.map((i) => i.data));
    },
    updateFriendApplications: (state, action: PayloadAction<{ senderId: string; update: Types.FriendApplicationUpdate }[]>) => {
      state.data = action.payload.reduce<Types.FriendApplication[]>(
        (friendApplications, i) => friendApplications.map((fa) => (fa.sender.userId === i.senderId ? applyEntityUpdate(fa, i.update) : fa)),
        state.data,
      );
    },
    removeFriendApplications: (state, action: PayloadAction<{ senderId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.senderId}`));
      state.data = state.data.filter((fa) => !remove.has(`${fa.sender.userId}`));
    },
    clearFriendApplications: (state) => {
      state.data = [];
    },
  },
});

export const { setFriendApplications, addFriendApplications, updateFriendApplications, removeFriendApplications, clearFriendApplications } = friendApplicationsSlice.actions;

export default friendApplicationsSlice.reducer;
