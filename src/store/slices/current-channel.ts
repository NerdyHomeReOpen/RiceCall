import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';
import { getDefaultChannel } from '@/utils/default';

interface CurrentChannelState {
  data: Types.MyChannel;
}

const initialState: CurrentChannelState = {
  data: getDefaultChannel(),
};

export const currentChannelSlice = createSlice({
  name: 'currentChannel',
  initialState,
  reducers: {
    setCurrentChannel: (state, action: PayloadAction<Types.MyChannel>) => {
      state.data = action.payload;
    },
    // Kept a channel because a user stays in it after sub-channels turn it into a category.
    updateCurrentChannel: (state, action: PayloadAction<{ channelId: string; update: Types.MyChannelUpdate }[]>) => {
      state.data = action.payload.reduce<Types.MyChannel>((channel, i) => (channel.channelId === i.channelId ? { ...applyEntityUpdate(channel, i.update), type: 'channel' } : channel), state.data);
    },
    clearCurrentChannel: (state) => {
      state.data = getDefaultChannel();
    },
  },
});

export const { setCurrentChannel, updateCurrentChannel, clearCurrentChannel } = currentChannelSlice.actions;

export default currentChannelSlice.reducer;
