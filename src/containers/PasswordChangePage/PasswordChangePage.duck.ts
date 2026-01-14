import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { storableError, type StorableError } from '../../util/errors';
import type { SharetribeSdk } from '@vansite/ts-sharetribe-flex-sdk';

interface ChangePasswordParams {
  newPassword: string;
  currentPassword: string;
}

interface ResetPasswordParams {
  email: string;
}

interface PasswordChangeState {
  changePasswordError: StorableError | null;
  changePasswordInProgress: boolean;
  passwordChanged: boolean;
  resetPasswordInProgress: boolean;
  resetPasswordError: StorableError | null;
}

// ================ Async thunks ================ //

export const changePasswordThunk = createAsyncThunk(
  'PasswordChangePage/changePassword',
  ({ newPassword, currentPassword }: ChangePasswordParams, { extra, rejectWithValue }) => {
    const sdk = extra as SharetribeSdk;
    return sdk.currentUser.changePassword({ newPassword, currentPassword }).catch(e => {
      return rejectWithValue(storableError(e));
    });
  }
);

// Backward compatible wrapper for the changePassword thunk
// Note: we unwrap the thunk so that the promise chain can be listened on presentational components.
export const changePassword = (params: ChangePasswordParams) => (dispatch: any) => {
  const { newPassword, currentPassword } = params;
  return dispatch(changePasswordThunk({ newPassword, currentPassword })).unwrap();
};

export const resetPasswordThunk = createAsyncThunk(
  'PasswordChangePage/resetPassword',
  ({ email }: ResetPasswordParams, { extra, rejectWithValue }) => {
    const sdk = extra as SharetribeSdk;
    return sdk.passwordReset.request({ email }).catch(e => {
      return rejectWithValue(storableError(e));
    });
  }
);

// Backward compatible wrapper for the resetPassword thunk
// Note: we unwrap the thunk so that the promise chain can be listened on presentational components.
export const resetPassword = (email: string) => (dispatch: any) => {
  return dispatch(resetPasswordThunk({ email })).unwrap();
};

// ================ Slice ================ //

const passwordChangeSlice = createSlice({
  name: 'PasswordChangePage',
  initialState: {
    changePasswordError: null as StorableError | null,
    changePasswordInProgress: false,
    passwordChanged: false,
    resetPasswordInProgress: false,
    resetPasswordError: null as StorableError | null,
  } as PasswordChangeState,
  reducers: {
    changePasswordClear: state => {
      state.changePasswordError = null;
      state.changePasswordInProgress = false;
      state.passwordChanged = false;
      state.resetPasswordInProgress = false;
      state.resetPasswordError = null;
    },
  },
  extraReducers: builder => {
    builder
      // Change password cases
      .addCase(changePasswordThunk.pending, state => {
        state.changePasswordInProgress = true;
        state.changePasswordError = null;
        state.passwordChanged = false;
      })
      .addCase(changePasswordThunk.fulfilled, state => {
        state.changePasswordInProgress = false;
        state.passwordChanged = true;
      })
      .addCase(changePasswordThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.changePasswordInProgress = false;
        state.changePasswordError = action.payload ? (action.payload as StorableError) : null;
      })
      // Reset password cases
      .addCase(resetPasswordThunk.pending, state => {
        state.resetPasswordInProgress = true;
        state.resetPasswordError = null;
      })
      .addCase(resetPasswordThunk.fulfilled, state => {
        state.resetPasswordInProgress = false;
      })
      .addCase(resetPasswordThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.resetPasswordInProgress = false;
        state.resetPasswordError = action.payload ? (action.payload as StorableError) : null;
      });
  },
});

export const { changePasswordClear } = passwordChangeSlice.actions;

export default passwordChangeSlice.reducer;
