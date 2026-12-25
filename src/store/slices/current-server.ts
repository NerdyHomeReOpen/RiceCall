import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';
import { getDefaultServer } from '@/utils/default';

interface CurrentServerState {
  data: Types.MyServer;
}

const initialState: CurrentServerState = {
  data: getDefaultServer(),
};

export const currentServerSlice = createSlice({
  name: 'currentServer',
  initialState,
  reducers: {
    setCurrentServer: (state, action: PayloadAction<Types.MyServer>) => {
      state.data = action.payload;
    },
    updateCurrentServer: (state, action: PayloadAction<Types.MyServerUpdate>) => {
      state.data = applyEntityUpdate(state.data, action.payload);
    },
    clearCurrentServer: (state) => {
      state.data = getDefaultServer();
    },
  },
});

export const { setCurrentServer, updateCurrentServer, clearCurrentServer } = currentServerSlice.actions;

export default currentServerSlice.reducer;
