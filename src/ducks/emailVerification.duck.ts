import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { storableError } from '../util/errors';
import { fetchCurrentUser } from './user.duck';

// ================ Types ================ //

interface EmailVerificationState {
  isVerified: boolean;
  verificationError: Error | null;
  verificationInProgress: boolean;
}

// ================ Async Thunk ================ //

export const verifyEmail = createAsyncThunk(
  'emailVerification/verifyEmail',
  (verificationToken: string, { dispatch, rejectWithValue, extra: sdk }: any) => {
    return sdk.currentUser
      .verifyEmail({ verificationToken })
      .then(() => {
        // Dispatch fetchCurrentUser after successful verification
        dispatch(fetchCurrentUser({ enforce: true }));
        return true;
      })
      .catch((e: Error) => {
        return rejectWithValue(storableError(e));
      });
  },
  {
    condition: (verificationToken: string, { getState }: any) => {
      const state = getState();
      if (state.emailVerification.verificationInProgress) {
        return false; // Don't dispatch if verification is already in progress
      }
      return true;
    },
  }
);

// Backward compatible wrapper for the thunk
export const verify = (verificationToken: string) => (dispatch: any) => {
  return dispatch(verifyEmail(verificationToken)).unwrap();
};

// ================ Slice ================ //

const initialState: EmailVerificationState = {
  isVerified: false,
  verificationError: null,
  verificationInProgress: false,
};

const emailVerificationSlice = createSlice({
  name: 'emailVerification',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(verifyEmail.pending, state => {
        state.verificationInProgress = true;
        state.verificationError = null;
      })
      .addCase(verifyEmail.fulfilled, state => {
        state.verificationInProgress = false;
        state.isVerified = true;
      })
      .addCase(verifyEmail.rejected, (state, action) => {
        state.verificationInProgress = false;
        state.verificationError = action.payload as Error | null;
      });
  },
});

export default emailVerificationSlice.reducer;

export type { EmailVerificationState };
