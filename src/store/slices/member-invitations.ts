import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface MemberInvitationsState {
  data: Types.MemberInvitation[];
}

const initialState: MemberInvitationsState = {
  data: [],
};

export const memberInvitationsSlice = createSlice({
  name: 'memberInvitations',
  initialState,
  reducers: {
    setMemberInvitations: (state, action: PayloadAction<Types.MemberInvitation[]>) => {
      state.data = action.payload;
    },
    addMemberInvitations: (state, action: PayloadAction<{ data: Types.MemberInvitation }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.server.serverId}`));
      state.data = state.data.filter((mi) => !add.has(`${mi.server.serverId}`)).concat(action.payload.map((i) => i.data));
    },
    updateMemberInvitations: (state, action: PayloadAction<{ serverId: string; update: Types.MemberInvitationUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MemberInvitation[]>(
        (memberInvitations, i) => memberInvitations.map((mi) => (mi.server.serverId === i.serverId ? applyEntityUpdate(mi, i.update) : mi)),
        state.data,
      );
    },
    removeMemberInvitations: (state, action: PayloadAction<{ serverId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.serverId}`));
      state.data = state.data.filter((mi) => !remove.has(`${mi.server.serverId}`));
    },
    clearMemberInvitations: (state) => {
      state.data = [];
    },
  },
});

export const { setMemberInvitations, addMemberInvitations, updateMemberInvitations, removeMemberInvitations, clearMemberInvitations } = memberInvitationsSlice.actions;

export default memberInvitationsSlice.reducer;
