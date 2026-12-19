import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { getDefaultChannel } from '@/utils/default';

interface CurrentChannelState {
  data: Types.Channel;
}

const initialState: CurrentChannelState = {
  data: getDefaultChannel(),
};

export const currentChannelSlice = createSlice({
  name: 'currentChannel',
  initialState,
  reducers: {
    setCurrentChannel: (state, action: PayloadAction<Types.Channel>) => {
      state.data = action.payload;
    },
    // Kept a channel because a user stays in it after sub-channels turn it into a category.
    updateCurrentChannel: (state, action: PayloadAction<Partial<Types.Channel | Types.Category>>) => {
      state.data = { ...state.data, ...action.payload, type: 'channel' };
    },
    clearCurrentChannel: (state) => {
      state.data = getDefaultChannel();
    },
  },
});

export const { setCurrentChannel, updateCurrentChannel, clearCurrentChannel } = currentChannelSlice.actions;

export default currentChannelSlice.reducer;
