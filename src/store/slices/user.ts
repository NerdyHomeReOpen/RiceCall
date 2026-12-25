import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';

import type * as Types from '@/types';

import { applyEntityUpdate } from '@/utils/entity-update';
import { getDefaultUser } from '@/utils/default';

interface UserState {
  data: Types.MyUser;
}

const initialState: UserState = {
  data: getDefaultUser(),
};

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<Types.MyUser>) => {
      state.data = action.payload;
    },
    updateUser: (state, action: PayloadAction<Types.MyUserUpdate>) => {
      state.data = applyEntityUpdate(state.data, action.payload);
    },
    clearUser: (state) => {
      state.data = getDefaultUser();
    },
  },
});

export const { setUser, updateUser, clearUser } = userSlice.actions;

export default userSlice.reducer;
