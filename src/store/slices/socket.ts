import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

interface SocketState {
  isSocketConnected: boolean;
  latency: number;
  // Grows with every reconnect: what Main Service sent in between is lost, so SocketManager reads its lists again.
  reconnectCount: number;
}

const initialState: SocketState = {
  isSocketConnected: false,
  latency: 0,
  reconnectCount: 0,
};

export const socketSlice = createSlice({
  name: 'socket',
  initialState,
  reducers: {
    setIsSocketConnected: (state, action: PayloadAction<boolean>) => {
      state.isSocketConnected = action.payload;
    },
    setLatency: (state, action: PayloadAction<number>) => {
      state.latency = action.payload;
    },
    countReconnect: (state) => {
      state.reconnectCount++;
    },
  },
});

export const { setIsSocketConnected, setLatency, countReconnect } = socketSlice.actions;

export default socketSlice.reducer;
