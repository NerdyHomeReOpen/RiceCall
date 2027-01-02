import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

interface UiState {
  selectedItemId: string | null;
  // By channel. Main Service keeps them too when the user leaves the channel and comes back.
  lastMessageTimes: Record<string, number>;
}

const initialState: UiState = {
  selectedItemId: null,
  lastMessageTimes: {},
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSelectedItemId: (state, action: PayloadAction<string | null>) => {
      state.selectedItemId = action.payload;
    },
    setLastMessageTime: (state, { payload }: PayloadAction<{ channelId: string; time: number }>) => {
      state.lastMessageTimes[payload.channelId] = payload.time;
    },
  },
});

export const { setSelectedItemId, setLastMessageTime } = uiSlice.actions;

export default uiSlice.reducer;
