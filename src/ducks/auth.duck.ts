import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import * as log from '../util/log';
import { storableError } from '../util/errors';
import { clearCurrentUser, fetchCurrentUser } from './user.duck';
import { createUserWithIdp } from '../util/api';

// ================ Types ================ //

interface AuthInfo {
  isAnonymous?: boolean;
  isLoggedInAs?: boolean;
  scopes?: string[];
}

interface AuthState {
  isAuthenticated: boolean;
  isLoggedInAs: boolean;
  authScopes: string[];
  authInfoLoaded: boolean;
  loginError: Error | null;
  loginInProgress: boolean;
  logoutError: Error | null;
  logoutInProgress: boolean;
  signupError: Error | null;
  signupInProgress: boolean;
  confirmError: Error | null;
  confirmInProgress: boolean;
}

interface LoginParams {
  username: string;
  password: string;
}

interface SignupParams {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  [key: string]: any;
}

interface RootState {
  auth: AuthState;
}

// Helper functions
const authenticated = (authInfo: AuthInfo | null): boolean => authInfo?.isAnonymous === false;
const loggedInAs = (authInfo: AuthInfo | null): boolean => authInfo?.isLoggedInAs === true;

// ================ Initial State ================ //

const initialState: AuthState = {
  isAuthenticated: false,

  // is marketplace operator logged in as a marketplace user
  isLoggedInAs: false,

  // scopes associated with current token
  authScopes: [],

  // auth info
  authInfoLoaded: false,

  // login
  loginError: null,
  loginInProgress: false,

  // logout
  logoutError: null,
  logoutInProgress: false,

  // signup
  signupError: null,
  signupInProgress: false,

  // confirm (create use with idp)
  confirmError: null,
  confirmInProgress: false,
};

// ================ Async Thunks ================ //

const authInfoThunk = createAsyncThunk('auth/authInfo', async (_: void, thunkAPI: any) => {
  const { extra: sdk } = thunkAPI;
  return sdk.authInfo().catch((e: Error) => {
    // Requesting auth info just reads the token from the token
    // store (i.e. cookies), and should not fail in normal
    // circumstances. If it fails, it's due to a programming
    // error. In that case we mark the operation done and dispatch
    // `null` success action that marks the user as unauthenticated.
    log.error(e, 'auth-info-failed');
    return null;
  });
});

const loginThunk = createAsyncThunk(
  'auth/login',
  ({ username, password }: LoginParams, thunkAPI: any) => {
    const { rejectWithValue, extra: sdk, dispatch } = thunkAPI;

    return sdk
      .login({ username, password })
      .then(() => {
        return dispatch(fetchCurrentUser({ afterLogin: true }));
      })
      .then(() => ({ username, password }))
      .catch((e: Error) => rejectWithValue(storableError(e)));
  },
  {
    condition: (_: LoginParams, { getState }: any) => {
      const state = getState();
      if (authenticationInProgress(state, 'loginInProgress')) {
        return false;
      }
    },
  }
);

const logoutThunk = createAsyncThunk('auth/logout', async (_: void, thunkAPI: any) => {
  const { rejectWithValue, extra: sdk, dispatch } = thunkAPI;

  return sdk
    .logout()
    .then(() => {
      dispatch(clearCurrentUser());
      log.clearUserId();
      return true;
    })
    .catch((e: Error) => rejectWithValue(storableError(e)));
}, {
  condition: (_: void, { getState }: any) => {
    const state = getState();
    if (authenticationInProgress(state)) {
      return false;
    }
  },
});

const signupThunk = createAsyncThunk(
  'auth/signup',
  (params: SignupParams, thunkAPI: any) => {
    const { rejectWithValue, extra: sdk, dispatch } = thunkAPI;

    return sdk.currentUser
      .create(params)
      .then(() =>
        dispatch(loginThunk({ username: params.email, password: params.password })).unwrap()
      )
      .then(() => params)
      .catch((e: Error) => {
        log.error(e, 'signup-failed', {
          email: params.email,
          firstName: params.firstName,
          lastName: params.lastName,
        });
        return rejectWithValue(storableError(e));
      });
  },
  {
    condition: (_: SignupParams, { getState }: any) => {
      const state = getState();
      if (authenticationInProgress(state, 'signupInProgress')) {
        return false;
      }
    },
  }
);

const signupWithIdpThunk = createAsyncThunk(
  'auth/signupWithIdp',
  (params: any, thunkAPI: any) => {
    const { rejectWithValue, dispatch } = thunkAPI;
    return createUserWithIdp(params)
      .then(() => dispatch(fetchCurrentUser({ afterLogin: true })))
      .then(() => params)
      .catch(e => {
        log.error(e, 'create-user-with-idp-failed', { params });
        return rejectWithValue(storableError(e));
      });
  },
  {
    condition: (_: any, { getState }: any) => {
      const state = getState();
      if (authenticationInProgress(state, 'confirmInProgress')) {
        return false;
      }
    },
  }
);

// ================ Slice ================ //

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {},
  extraReducers: builder => {
    // Auth Info
    builder.addCase(authInfoThunk.fulfilled, (state, action) => {
      const payload = action.payload;
      state.authInfoLoaded = true;
      state.isAuthenticated = authenticated(payload);
      state.isLoggedInAs = loggedInAs(payload);
      state.authScopes = payload?.scopes || [];
    });

    // Login
    builder
      .addCase(loginThunk.pending, state => {
        state.loginInProgress = true;
        state.loginError = null;
        state.logoutError = null;
        state.signupError = null;
      })
      .addCase(loginThunk.fulfilled, state => {
        state.loginInProgress = false;
        state.isAuthenticated = true;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.loginInProgress = false;
        state.loginError = action.payload as Error | null;
      });

    // Logout
    builder
      .addCase(logoutThunk.pending, state => {
        state.logoutInProgress = true;
        state.loginError = null;
        state.logoutError = null;
      })
      .addCase(logoutThunk.fulfilled, state => {
        state.logoutInProgress = false;
        state.isAuthenticated = false;
        state.isLoggedInAs = false;
        state.authScopes = [];
      })
      .addCase(logoutThunk.rejected, (state, action) => {
        state.logoutInProgress = false;
        state.logoutError = action.payload as Error | null;
      });

    // Signup
    builder
      .addCase(signupThunk.pending, state => {
        state.signupInProgress = true;
        state.loginError = null;
        state.signupError = null;
      })
      .addCase(signupThunk.fulfilled, state => {
        state.signupInProgress = false;
      })
      .addCase(signupThunk.rejected, (state, action) => {
        state.signupInProgress = false;
        state.signupError = action.payload as Error | null;
      });

    // Signup with IDP (Confirm)
    builder
      .addCase(signupWithIdpThunk.pending, state => {
        state.confirmInProgress = true;
        state.loginError = null;
        state.confirmError = null;
      })
      .addCase(signupWithIdpThunk.fulfilled, state => {
        state.confirmInProgress = false;
        state.isAuthenticated = true;
      })
      .addCase(signupWithIdpThunk.rejected, (state, action) => {
        state.confirmInProgress = false;
        state.confirmError = action.payload as Error | null;
      });
  },
});

export { logoutThunk };
export default authSlice.reducer;

// ================ Selectors ================ //

export const authenticationInProgress = (
  state: { auth: AuthState },
  nextInProgress: 'any' | 'loginInProgress' | 'logoutInProgress' | 'signupInProgress' | 'confirmInProgress' = 'any'
): boolean => {
  const { loginInProgress, logoutInProgress, signupInProgress, confirmInProgress } = state.auth;
  const anyInProgress =
    loginInProgress || logoutInProgress || signupInProgress || confirmInProgress;
  return nextInProgress === 'loginInProgress'
    ? loginInProgress || logoutInProgress || confirmInProgress
    : nextInProgress === 'logoutInProgress'
    ? logoutInProgress
    : nextInProgress === 'signupInProgress'
    ? signupInProgress
    : nextInProgress === 'confirmInProgress'
    ? confirmInProgress
    : anyInProgress;
};

// ================ Thunk Wrappers ================ //
// These maintain the same API as the original thunks

export const login = (username: string, password: string) => (dispatch: any) => {
  return dispatch(loginThunk({ username, password })).unwrap();
};

export const logout = () => (dispatch: any) => {
  return dispatch(logoutThunk()).unwrap();
};

export const signup = (params: SignupParams) => (dispatch: any) => {
  return dispatch(signupThunk(params)).unwrap();
};

export const signupWithIdp = (params: any) => (dispatch: any) => {
  return dispatch(signupWithIdpThunk(params)).unwrap();
};

export const authInfo = () => (dispatch: any) => {
  return dispatch(authInfoThunk()).unwrap();
};

export type { AuthState, AuthInfo, LoginParams, SignupParams };
