import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface MemberApplicationsState {
  data: Types.MemberApplication[];
}

const initialState: MemberApplicationsState = {
  data: [],
};

export const memberApplicationsSlice = createSlice({
  name: 'memberApplications',
  initialState,
  reducers: {
    setMemberApplications: (state, action: PayloadAction<Types.MemberApplication[]>) => {
      state.data = action.payload;
    },
    addMemberApplications: (state, action: PayloadAction<{ data: Types.MemberApplication }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.sender.userId}#${i.data.serverId}`));
      state.data = state.data.filter((ma) => !add.has(`${ma.sender.userId}#${ma.serverId}`)).concat(action.payload.map((i) => i.data));
    },
    updateMemberApplications: (state, action: PayloadAction<{ userId: string; serverId: string; update: Types.MemberApplicationUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MemberApplication[]>(
        (memberApplications, i) => memberApplications.map((ma) => (ma.sender.userId === i.userId && ma.serverId === i.serverId ? applyEntityUpdate(ma, i.update) : ma)),
        state.data,
      );
    },
    removeMemberApplications: (state, action: PayloadAction<{ userId: string; serverId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.userId}#${i.serverId}`));
      state.data = state.data.filter((ma) => !remove.has(`${ma.sender.userId}#${ma.serverId}`));
    },
    clearMemberApplications: (state) => {
      state.data = [];
    },
  },
});

export const { setMemberApplications, addMemberApplications, updateMemberApplications, removeMemberApplications, clearMemberApplications } = memberApplicationsSlice.actions;

export default memberApplicationsSlice.reducer;
