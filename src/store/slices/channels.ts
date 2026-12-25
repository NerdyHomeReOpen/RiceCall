import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';

interface ChannelsState {
  data: Types.MyChannel[];
}

const initialState: ChannelsState = {
  data: [],
};

export const channelsSlice = createSlice({
  name: 'channels',
  initialState,
  reducers: {
    setChannels: (state, action: PayloadAction<Types.MyChannel[]>) => {
      state.data = action.payload;
    },
    addChannels: (state, action: PayloadAction<{ data: Types.MyChannel }[]>) => {
      const add = new Set(action.payload.map((i) => `${i.data.channelId}`));
      state.data = state.data.filter((c) => !add.has(`${c.channelId}`)).concat(action.payload.map((i) => i.data));
    },
    updateChannels: (state, action: PayloadAction<{ channelId: string; update: Types.MyChannelUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MyChannel[]>((channels, i) => channels.map((c) => (c.channelId === i.channelId ? applyEntityUpdate(c, i.update) : c)), state.data);
    },
    removeChannels: (state, action: PayloadAction<{ channelId: string }[]>) => {
      const remove = new Set(action.payload.map((i) => `${i.channelId}`));
      state.data = state.data.filter((c) => !remove.has(`${c.channelId}`));
    },
    clearChannels: (state) => {
      state.data = [];
    },
  },
});

export const { setChannels, addChannels, updateChannels, removeChannels, clearChannels } = channelsSlice.actions;

export default channelsSlice.reducer;
