import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

interface QueueMembersState {
  data: Types.QueueMemberEntry[];
}

const initialState: QueueMembersState = {
  data: [],
};

export const queueMembersSlice = createSlice({
  name: 'queueMembers',
  initialState,
  reducers: {
    setQueueMembers: (state, action: PayloadAction<Types.QueueMemberEntry[]>) => {
      state.data = action.payload;
    },
    clearQueueMembers: (state) => {
      state.data = [];
    },
  },
});

export const { setQueueMembers, clearQueueMembers } = queueMembersSlice.actions;

export default queueMembersSlice.reducer;
