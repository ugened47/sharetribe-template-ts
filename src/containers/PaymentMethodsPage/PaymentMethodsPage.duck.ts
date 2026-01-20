import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { storableError, type StorableError } from '../../util/errors';
import * as log from '../../util/log';
import { fetchCurrentUser } from '../../ducks/user.duck';
import { setInitialValuesEmpty as setInitialValuesForPaymentMethods } from '../../ducks/paymentMethods.duck';
import type { SharetribeSdk, StripeSetupIntents } from '@vansite/ts-sharetribe-flex-sdk';

interface PaymentMethodsPageState {
  setupIntentInProgress: boolean;
  setupIntentError: StorableError | null;
  setupIntent: Omit<StripeSetupIntents, 'attributes'> | null;
  stripeCustomerFetched: boolean;
  stripeCustomerFetchError: StorableError | null;
}

// ================ Async thunks ================ //

export const createStripeSetupIntentThunk = createAsyncThunk(
  'PaymentMethodsPage/createStripeSetupIntent',
  (_, { extra, rejectWithValue }) => {
    const sdk = extra as SharetribeSdk;
    return sdk.stripeSetupIntents
      .create({ params: {} })
      .then(response => {
        const setupIntent = response.data.data;
        return setupIntent;
      })
      .catch((e: unknown) => {
        const error = storableError(e);
        log.error(e as Error, 'create-setup-intent-failed');
        return rejectWithValue(error);
      });
  }
);

export const stripeCustomerThunk = createAsyncThunk(
  'PaymentMethodsPage/stripeCustomer',
  (_, { dispatch, extra, rejectWithValue }) => {
    const sdk = extra as SharetribeSdk;
    const fetchCurrentUserOptions = {
      callParams: { include: ['stripeCustomer.defaultPaymentMethod'] },
      updateHasListings: false,
      updateNotifications: false,
      enforce: true,
    };

    return dispatch(fetchCurrentUser(fetchCurrentUserOptions))
      .then((response: any) => {
        return response;
      })
      .catch((e: unknown) => {
        const error = storableError(e);
        log.error(e as Error, 'fetch-stripe-customer-failed');
        return rejectWithValue(error);
      });
  }
);

// Backward compatible wrapper functions
export const createStripeSetupIntent = () => (dispatch: any) => {
  return dispatch(createStripeSetupIntentThunk()).unwrap();
};

export const stripeCustomer = () => (dispatch: any) => {
  return dispatch(stripeCustomerThunk()).unwrap();
};

// ================ Slice ================ //

const paymentMethodsPageSlice = createSlice({
  name: 'PaymentMethodsPage',
  initialState: {
    setupIntentInProgress: false,
    setupIntentError: null,
    setupIntent: null,
    stripeCustomerFetched: false,
    stripeCustomerFetchError: null,
  } as PaymentMethodsPageState,
  reducers: {},
  extraReducers: builder => {
    builder
      // Setup Intent cases
      .addCase(createStripeSetupIntentThunk.pending, state => {
        state.setupIntentInProgress = true;
        state.setupIntentError = null;
      })
      .addCase(createStripeSetupIntentThunk.fulfilled, (state, action) => {
        state.setupIntentInProgress = false;
        state.setupIntentError = null;
        state.setupIntent = action.payload;
      })
      .addCase(createStripeSetupIntentThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.setupIntentInProgress = false;
        state.setupIntentError = action.payload as StorableError;
      })
      // Stripe Customer cases
      .addCase(stripeCustomerThunk.pending, state => {
        state.stripeCustomerFetched = false;
        state.stripeCustomerFetchError = null;
      })
      .addCase(stripeCustomerThunk.fulfilled, state => {
        state.stripeCustomerFetched = true;
      })
      .addCase(stripeCustomerThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.stripeCustomerFetchError = action.payload as StorableError;
      });
  },
});

export default paymentMethodsPageSlice.reducer;

// ================ Load Data ================ //

export const loadData = () => (dispatch: any, getState: any, sdk: SharetribeSdk) => {
  dispatch(setInitialValuesForPaymentMethods());

  return dispatch(stripeCustomer());
};
