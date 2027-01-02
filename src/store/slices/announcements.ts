import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

interface AnnouncementsState {
  data: Types.Announcement[];
}

const initialState: AnnouncementsState = {
  data: [],
};

export const announcementsSlice = createSlice({
  name: 'announcements',
  initialState,
  reducers: {
    setAnnouncements: (state, action: PayloadAction<Types.Announcement[]>) => {
      state.data = action.payload;
    },
  },
});

export const { setAnnouncements } = announcementsSlice.actions;

export default announcementsSlice.reducer;
