import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { storableError } from '../../util/errors';

interface ResetPasswordParams {
  email: string;
  passwordResetToken: string;
  newPassword: string;
}

interface ResetPasswordThunkArgs {
  extra: any;
  rejectWithValue: Function;
}

// ================ Async thunk ================ //

export const resetPasswordThunk = createAsyncThunk(
  'PasswordResetPage/resetPassword',
  ({ email, passwordResetToken, newPassword }: ResetPasswordParams, { extra: sdk, rejectWithValue }: ResetPasswordThunkArgs) => {
    const params = { email, passwordResetToken, newPassword };
    return sdk.passwordReset.reset(params).catch((e: unknown) => {
      return rejectWithValue(storableError(e));
    });
  }
);

// Backward compatible wrapper for the thunk
// Note: we unwrap the thunk so that the promise chain can be listened on presentational components.
export const resetPassword = (email: string, passwordResetToken: string, newPassword: string) => (dispatch: any) => {
  return dispatch(resetPasswordThunk({ email, passwordResetToken, newPassword })).unwrap();
};

// ================ Slice ================ //

interface PasswordResetState {
  resetPasswordInProgress: boolean;
  resetPasswordError: any;
}

const passwordResetSlice = createSlice({
  name: 'PasswordResetPage',
  initialState: {
    resetPasswordInProgress: false,
    resetPasswordError: null,
  } as PasswordResetState,
  reducers: {},
  extraReducers: builder => {
    builder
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
        state.resetPasswordError = action.payload;
      });
  },
});

export default passwordResetSlice.reducer;