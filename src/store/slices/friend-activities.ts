import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

interface FriendActivitiesState {
  data: Types.MyFriendActivity[];
}

const initialState: FriendActivitiesState = {
  data: [],
};

export const friendActivitiesSlice = createSlice({
  name: 'friendActivities',
  initialState,
  reducers: {
    setFriendActivities: (state, action: PayloadAction<Types.MyFriendActivity[]>) => {
      state.data = action.payload;
    },
    addFriendActivities: (state, action: PayloadAction<Types.MyFriendActivity[]>) => {
      state.data = action.payload.concat(state.data);
    },
    clearFriendActivities: (state) => {
      state.data = [];
    },
  },
});

export const { setFriendActivities, addFriendActivities, clearFriendActivities } = friendActivitiesSlice.actions;

export default friendActivitiesSlice.reducer;
