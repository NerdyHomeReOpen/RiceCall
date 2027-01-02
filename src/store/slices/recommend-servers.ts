import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

interface RecommendServersState {
  data: Types.RecommendServer[];
}

const initialState: RecommendServersState = {
  data: [],
};

export const recommendServersSlice = createSlice({
  name: 'recommendServers',
  initialState,
  reducers: {
    setRecommendServers: (state, action: PayloadAction<Types.RecommendServer[]>) => {
      state.data = action.payload;
    },
  },
});

export const { setRecommendServers } = recommendServersSlice.actions;

export default recommendServersSlice.reducer;
