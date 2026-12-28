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
    // For activities that arrived during a read, whose answer may hold them already; the App's own entries have no ID to compare.
    addMissingFriendActivities: (state, action: PayloadAction<Types.MyFriendActivity[]>) => {
      const isMissing = (activity: Types.MyFriendActivity) => state.data.find((fa) => fa.user.userId === activity.user.userId)?.content !== activity.content;
      state.data = action.payload.filter(isMissing).concat(state.data);
    },
    clearFriendActivities: (state) => {
      state.data = [];
    },
  },
});

export const { setFriendActivities, addFriendActivities, addMissingFriendActivities, clearFriendActivities } = friendActivitiesSlice.actions;

export default friendActivitiesSlice.reducer;
