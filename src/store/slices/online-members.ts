import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface OnlineMembersState {
  data: Types.OnlineMember[];
}

const initialState: OnlineMembersState = {
  data: [],
};

export const onlineMembersSlice = createSlice({
  name: 'onlineMembers',
  initialState,
  reducers: {
    setOnlineMembers: (state, action: PayloadAction<Types.OnlineMember[]>) => {
      state.data = action.payload;
    },
    addOnlineMembers: (state, action: PayloadAction<{ data: Types.OnlineMember }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.userId}#${i.data.properties.serverId}`));
      state.data = state.data.filter((om) => !add.has(`${om.userId}#${om.properties.serverId}`)).concat(action.payload.map((i) => i.data));
    },
    updateOnlineMembers: (state, action: PayloadAction<{ userId: string; serverId: string; update: Types.OnlineMemberUpdate }[]>) => {
      state.data = action.payload.reduce<Types.OnlineMember[]>(
        (onlineMembers, i) => onlineMembers.map((om) => (om.userId === i.userId && om.properties.serverId === i.serverId ? applyEntityUpdate(om, i.update) : om)),
        state.data,
      );
    },
    removeOnlineMembers: (state, action: PayloadAction<{ userId: string; serverId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.userId}#${i.serverId}`));
      state.data = state.data.filter((om) => !remove.has(`${om.userId}#${om.properties.serverId}`));
    },
    clearOnlineMembers: (state) => {
      state.data = [];
    },
  },
});

export const { setOnlineMembers, addOnlineMembers, updateOnlineMembers, removeOnlineMembers, clearOnlineMembers } = onlineMembersSlice.actions;

export default onlineMembersSlice.reducer;
