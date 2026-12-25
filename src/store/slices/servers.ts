import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface ServersState {
  data: Types.MyServer[];
}

const initialState: ServersState = {
  data: [],
};

export const serversSlice = createSlice({
  name: 'servers',
  initialState,
  reducers: {
    setServers: (state, action: PayloadAction<Types.MyServer[]>) => {
      state.data = action.payload;
    },
    addServers: (state, action: PayloadAction<{ data: Types.MyServer }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.serverId}`));
      state.data = state.data.filter((s) => !add.has(`${s.serverId}`)).concat(action.payload.map((i) => i.data));
    },
    updateServers: (state, action: PayloadAction<{ serverId: string; update: Types.MyServerUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MyServer[]>((servers, i) => servers.map((s) => (s.serverId === i.serverId ? applyEntityUpdate(s, i.update) : s)), state.data);
    },
    removeServers: (state, action: PayloadAction<{ serverId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.serverId}`));
      state.data = state.data.filter((s) => !remove.has(`${s.serverId}`));
    },
    clearServers: (state) => {
      state.data = [];
    },
  },
});

export const { setServers, addServers, updateServers, removeServers, clearServers } = serversSlice.actions;

export default serversSlice.reducer;
