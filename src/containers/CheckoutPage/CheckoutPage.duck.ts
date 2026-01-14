import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { SharetribeSdk } from '@vansite/ts-sharetribe-flex-sdk';
import pick from 'lodash/pick';
import { initiatePrivileged, transitionPrivileged } from '../../util/api';
import { denormalisedResponseEntities } from '../../util/data';
import { storableError } from '../../util/errors';
import * as log from '../../util/log';
import { setCurrentUserHasOrders, fetchCurrentUser } from '../../ducks/user.duck';

// ================ Async thunks ================ //

////////////////////
// Initiate Order //
////////////////////
interface InitiateOrderParams {
  orderParams: any;
  processAlias?: string;
  transactionId?: any;
  transitionName: string;
  isPrivilegedTransition: boolean;
}

interface OrderResponse {
  id: string;
  attributes: any;
  type: string;
}

const initiateOrderPayloadCreator = (
  params: InitiateOrderParams,
  { dispatch, extra: sdk, rejectWithValue }: { dispatch?: any; extra: SharetribeSdk; rejectWithValue: any }
): Promise<OrderResponse> => {
  // If we already have a transaction ID, we should transition, not initiate.
  const isTransition = !!params.transactionId;

  const { deliveryMethod, quantity, bookingDates, ...otherOrderParams } = params.orderParams;
  const quantityMaybe = quantity ? { stockReservationQuantity: quantity } : {};
  const bookingParamsMaybe = bookingDates || {};

  // Parameters only for client app's server
  const orderData = deliveryMethod ? { deliveryMethod } : {};

  // Parameters for Marketplace API
  const transitionParams = {
    ...quantityMaybe,
    ...bookingParamsMaybe,
    ...otherOrderParams,
  };

  const bodyParams = isTransition
    ? {
        id: params.transactionId,
        transition: params.transitionName,
        params: transitionParams,
      }
    : {
        processAlias: params.processAlias,
        transition: params.transitionName,
        params: transitionParams,
      };
  const queryParams = {
    include: ['booking', 'provider'],
    expand: true,
  };

  const handleSuccess = (response: any) => {
    const entities = denormalisedResponseEntities(response);
    const order = entities[0];
    if (dispatch) {
      dispatch(setCurrentUserHasOrders());
    }
    return order;
  };

  const handleError = (e: any) => {
    const transactionIdMaybe = params.transactionId ? { transactionId: params.transactionId.uuid } : {};
    log.error(e, 'initiate-order-failed', {
      ...transactionIdMaybe,
      listingId: params.orderParams.listingId.uuid,
      ...quantityMaybe,
      ...bookingParamsMaybe,
      ...orderData,
      statusText: e.statusText,
    });
    return rejectWithValue(storableError(e));
  };

  if (isTransition && params.isPrivilegedTransition) {
    // transition privileged
    return transitionPrivileged({ isSpeculative: false, orderData, bodyParams, queryParams })
      .then(handleSuccess)
      .catch(handleError);
  } else if (isTransition) {
    // transition non-privileged
    return sdk.transactions
      .transition(bodyParams as any, queryParams)
      .then(handleSuccess)
      .catch(handleError);
  } else if (params.isPrivilegedTransition) {
    // initiate privileged
    return initiatePrivileged({ isSpeculative: false, orderData, bodyParams, queryParams })
      .then(handleSuccess)
      .catch(handleError);
  } else {
    // initiate non-privileged
    return sdk.transactions
      .initiate(bodyParams as any, queryParams)
      .then(handleSuccess)
      .catch(handleError);
  }
};

export const initiateOrderThunk = createAsyncThunk<
  OrderResponse,
  InitiateOrderParams,
  { state: any; extra: SharetribeSdk }
>(
  'CheckoutPage/initiateOrder',
  initiateOrderPayloadCreator
);
// Backward compatible wrapper function for initiateOrder
export const initiateOrder = (
  orderParams: any,
  transitionName: string,
  isPrivilegedTransition: boolean,
  processAlias?: string,
  transactionId?: any
) => (dispatch: any) => {
  return dispatch(
    initiateOrderThunk({
      orderParams,
      processAlias,
      transactionId,
      transitionName,
      isPrivilegedTransition,
    })
  ).unwrap();
};

/////////////////////
// Confirm Payment //
/////////////////////
interface ConfirmPaymentParams {
  transactionId: string;
  transitionName: string;
  transitionParams?: {};
}

const confirmPaymentPayloadCreator = (
  params: ConfirmPaymentParams,
  { extra: sdk, rejectWithValue }: { extra: SharetribeSdk; rejectWithValue: any }
): Promise<OrderResponse> => {
  const bodyParams = {
    id: params.transactionId,
    transition: params.transitionName,
    params: params.transitionParams || {},
  };
  const queryParams = {
    include: ['booking', 'provider'],
    expand: true,
  };

  return sdk.transactions
    .transition(bodyParams, queryParams)
    .then(response => {
      const order = response.data.data;
      return order;
    })
    .catch(e => {
      const transactionIdMaybe = params.transactionId ? { transactionId: (params.transactionId as any).uuid } : {};
      log.error(e, 'initiate-order-failed', {
        ...transactionIdMaybe,
      });
      return rejectWithValue(storableError(e));
    });
};

export const confirmPaymentThunk = createAsyncThunk<
  OrderResponse,
  ConfirmPaymentParams,
  { state: any; extra: SharetribeSdk }
>(
  'CheckoutPage/confirmPayment',
  confirmPaymentPayloadCreator
);
// Backward compatible wrapper function for confirmPayment
export const confirmPayment = (
  transactionId: string,
  transitionName: string,
  transitionParams: {} = {}
) => (dispatch: any) => {
  return dispatch(
    confirmPaymentThunk({
      transactionId,
      transitionName,
      transitionParams,
    })
  ).unwrap();
};

//////////////////
// Send Message //
//////////////////
interface SendMessageParams {
  message?: string;
  id: string;
}

const sendMessagePayloadCreator = (
  params: SendMessageParams,
  { extra: sdk, rejectWithValue }: { extra: SharetribeSdk; rejectWithValue: any }
) => {
  if (params.message) {
    return sdk.messages
      .send({ transactionId: params.id, content: params.message })
      .then(() => {
        return { orderId: params.id, messageSuccess: true };
      })
      .catch(e => {
        log.error(e, 'initial-message-send-failed', { txId: params.id });
        return { orderId: params.id, messageSuccess: false };
      });
  } else {
    return { orderId: params.id, messageSuccess: true };
  }
};

export const sendMessageThunk = createAsyncThunk<
  { orderId: string; messageSuccess: boolean },
  SendMessageParams,
  { state: any; extra: SharetribeSdk }
>(
  'CheckoutPage/sendMessage',
  sendMessagePayloadCreator
);
// Backward compatible wrapper function for sendMessage
export const sendMessage = (params: SendMessageParams) => (dispatch: any) => {
  return dispatch(sendMessageThunk(params)).unwrap();
};

//////////////////////
// Initiate Inquiry //
//////////////////////

interface InitiateInquiryParams {
  inquiryParams: any;
  processAlias?: string;
  transitionName: string;
}

const initiateInquiryPayloadCreator = (
  params: InitiateInquiryParams,
  { extra: sdk, rejectWithValue }: { extra: SharetribeSdk; rejectWithValue: any }
): Promise<string> => {
  if (!params.processAlias) {
    const error = new Error('No transaction process attached to listing');
    log.error(error, 'listing-process-missing', {
      listingId: params?.inquiryParams?.listingId?.uuid,
    });
    return rejectWithValue(storableError(error));
  }

  const bodyParams = {
    transition: params.transitionName,
    processAlias: params.processAlias,
    params: params.inquiryParams,
  };
  const queryParams = {
    include: ['provider'],
    expand: true,
  };

  return sdk.transactions
    .initiate(bodyParams as any, queryParams)
    .then(response => {
      const transactionId = (response.data.data as any).id;
      return transactionId;
    })
    .catch(e => {
      return rejectWithValue(storableError(e));
    });
};

export const initiateInquiryThunk = createAsyncThunk<
  string,
  InitiateInquiryParams,
  { state: any; extra: SharetribeSdk }
>(
  'CheckoutPage/initiateInquiry',
  initiateInquiryPayloadCreator
);
// Backward compatible wrapper function for initiateInquiryWithoutPayment
/**
 * Initiate transaction against default-inquiry process
 * Note: At this point inquiry transition is made directly against Marketplace API.
 *       So, client app's server is not involved here unlike with transitions including payments.
 *
 * @param {Object} params
 * @param {Object} params.inquiryParams contains listingId and protectedData
 * @param {String} params.processAlias 'default-inquiry/release-1'
 * @param {String} params.transitionName 'transition/inquire-without-payment'
 * @returns
 */
export const initiateInquiryWithoutPayment = (
  inquiryParams: any,
  transitionName: string,
  processAlias?: string
) => (dispatch: any) => {
  return dispatch(
    initiateInquiryThunk({
      inquiryParams,
      processAlias,
      transitionName,
    })
  ).unwrap();
};

///////////////////////////
// Speculate Transaction //
///////////////////////////
/**
 * Initiate or transition the speculative transaction with the given
 * booking details
 *
 * The API allows us to do speculative transaction initiation and
 * transitions. This way we can create a test transaction and get the
 * actual pricing information as if the transaction had been started,
 * without affecting the actual data.
 *
 * We store this speculative transaction in the page store and use the
 * pricing info for the booking breakdown to get a proper estimate for
 * the price with the chosen information.
 */

interface SpeculateTransactionParams extends Omit<InitiateOrderParams, 'orderParams'> {
  orderParams: any;
}

const speculateTransactionPayloadCreator = (
  params: SpeculateTransactionParams,
  { dispatch, extra: sdk, rejectWithValue }: { dispatch?: any; extra: SharetribeSdk; rejectWithValue: any }
): Promise<OrderResponse> => {
  // If we already have a transaction ID, we should transition, not initiate.
  const isTransition = !!params.transactionId;

  const {
    deliveryMethod,
    priceVariantName,
    quantity,
    bookingDates,
    ...otherOrderParams
  } = params.orderParams;
  const quantityMaybe = quantity ? { stockReservationQuantity: quantity } : {};
  const bookingParamsMaybe = bookingDates || {};

  // Parameters only for client app's server
  const orderData = {
    ...(deliveryMethod ? { deliveryMethod } : {}),
    ...(priceVariantName ? { priceVariantName } : {}),
  };

  // Parameters for Marketplace API
  const transitionParams = {
    ...quantityMaybe,
    ...bookingParamsMaybe,
    ...otherOrderParams,
    cardToken: 'CheckoutPage_speculative_card_token',
  };

  const bodyParams = isTransition
    ? {
        id: params.transactionId,
        transition: params.transitionName,
        params: transitionParams,
      }
    : {
        processAlias: params.processAlias,
        transition: params.transitionName,
        params: transitionParams,
      };

  const queryParams = {
    include: ['booking', 'provider'],
    expand: true,
  };

  const handleSuccess = (response: any) => {
    const entities = denormalisedResponseEntities(response);
    if (entities.length !== 1) {
      throw new Error('Expected a resource in the speculate response');
    }
    const tx = entities[0];
    return tx;
  };

  const handleError = (e: any) => {
    log.error(e, 'speculate-transaction-failed', {
      listingId: transitionParams.listingId.uuid,
      ...quantityMaybe,
      ...bookingParamsMaybe,
      ...orderData,
      statusText: e.statusText,
    });
    return rejectWithValue(storableError(e));
  };

  if (isTransition && params.isPrivilegedTransition) {
    // transition privileged
    return transitionPrivileged({ isSpeculative: true, orderData, bodyParams, queryParams })
      .then(handleSuccess)
      .catch(handleError);
  } else if (isTransition) {
    // transition non-privileged
    return sdk.transactions
      .transitionSpeculative(bodyParams as any, queryParams)
      .then(handleSuccess)
      .catch(handleError);
  } else if (params.isPrivilegedTransition) {
    // initiate privileged
    return initiatePrivileged({ isSpeculative: true, orderData, bodyParams, queryParams })
      .then(handleSuccess)
      .catch(handleError);
  } else {
    // initiate non-privileged
    return sdk.transactions
      .initiateSpeculative(bodyParams as any, queryParams)
      .then(handleSuccess)
      .catch(handleError);
  }
};

export const speculateTransactionThunk = createAsyncThunk<
  OrderResponse,
  SpeculateTransactionParams,
  { state: any; extra: SharetribeSdk }
>(
  'CheckoutPage/speculateTransaction',
  speculateTransactionPayloadCreator
);
// Backward compatible wrapper function for speculateTransaction
export const speculateTransaction = (
  orderParams: any,
  transitionName: string,
  isPrivilegedTransition: boolean,
  processAlias?: string,
  transactionId?: any
) => (dispatch: any) => {
  return dispatch(
    speculateTransactionThunk({
      orderParams,
      processAlias,
      transactionId,
      transitionName,
      isPrivilegedTransition,
    })
  ).unwrap();
};

///////////////////////////
// Fetch Stripe Customer //
///////////////////////////
interface StripeCustomerParams {}

const stripeCustomerPayloadCreator = (
  params: StripeCustomerParams,
  { dispatch, rejectWithValue }: { dispatch?: any; rejectWithValue: any }
) => {
  const fetchCurrentUserOptions = {
    callParams: { include: ['stripeCustomer.defaultPaymentMethod'] },
    updateHasListings: false,
    updateNotifications: false,
    enforce: true,
  };

  if (dispatch) {
    return dispatch(fetchCurrentUser(fetchCurrentUserOptions))
      .then((response: any) => {
        return response;
      })
      .catch((e: any) => {
        return rejectWithValue(storableError(e));
      });
  }

  return Promise.reject(new Error('Dispatch function not available'));
};

export const stripeCustomerThunk = createAsyncThunk<
  any,
  StripeCustomerParams,
  { state: any; extra: any }
>(
  'CheckoutPage/stripeCustomer',
  stripeCustomerPayloadCreator
);
// Backward compatible wrapper function for stripeCustomer
export const stripeCustomer = () => (dispatch: any) => {
  return dispatch(stripeCustomerThunk({})).unwrap();
};

// ================ Slice ================ //

interface CheckoutPageState {
  listing: any | null;
  orderData: any | null;
  speculateTransactionInProgress: boolean;
  speculateTransactionError: any | null;
  speculatedTransaction: any | null;
  isClockInSync: boolean;
  transaction: any | null;
  initiateOrderError: any | null;
  confirmPaymentError: any | null;
  stripeCustomerFetched: boolean;
  initiateInquiryInProgress: boolean;
  initiateInquiryError: any | null;
}

const initialState: CheckoutPageState = {
  listing: null,
  orderData: null,
  speculateTransactionInProgress: false,
  speculateTransactionError: null,
  speculatedTransaction: null,
  isClockInSync: false,
  transaction: null,
  initiateOrderError: null,
  confirmPaymentError: null,
  stripeCustomerFetched: false,
  initiateInquiryInProgress: false,
  initiateInquiryError: null,
};

const checkoutPageSlice = createSlice({
  name: 'CheckoutPage',
  initialState,
  reducers: {
    setInitialValues: (state, action: { payload: Partial<CheckoutPageState> }) => {
      return { ...initialState, ...pick(action.payload, Object.keys(initialState)) };
    },
  },
  extraReducers: builder => {
    builder
      // Initiate Order cases
      .addCase(initiateOrderThunk.pending, state => {
        state.initiateOrderError = null;
      })
      .addCase(initiateOrderThunk.fulfilled, (state, action) => {
        state.transaction = action.payload;
      })
      .addCase(initiateOrderThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.initiateOrderError = action.payload;
      })
      // Confirm Payment cases
      .addCase(confirmPaymentThunk.pending, state => {
        state.confirmPaymentError = null;
      })
      .addCase(confirmPaymentThunk.fulfilled, state => {
        // Payment confirmed successfully, no state change needed
      })
      .addCase(confirmPaymentThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.confirmPaymentError = action.payload;
      })
      // Speculate Transaction cases
      .addCase(speculateTransactionThunk.pending, state => {
        state.speculateTransactionInProgress = true;
        state.speculateTransactionError = null;
        state.speculatedTransaction = null;
      })
      .addCase(speculateTransactionThunk.fulfilled, (state, action) => {
        // Check that the local devices clock is within a minute from the server
        const lastTransitionedAt = action.payload?.attributes?.lastTransitionedAt;
        const localTime = new Date();
        const minute = 60000;
        state.speculateTransactionInProgress = false;
        state.speculatedTransaction = action.payload;
        state.isClockInSync =
          Math.abs((lastTransitionedAt?.getTime() || 0) - localTime.getTime()) < minute;
      })
      .addCase(speculateTransactionThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
        state.speculateTransactionInProgress = false;
        state.speculateTransactionError = action.payload;
      })
      // Stripe Customer cases
      .addCase(stripeCustomerThunk.pending, state => {
        state.stripeCustomerFetched = false;
      })
      .addCase(stripeCustomerThunk.fulfilled, state => {
        state.stripeCustomerFetched = true;
      })
      .addCase(stripeCustomerThunk.rejected, (state, action) => {
        console.error(action.payload); // eslint-disable-line no-console
      })
      // Initiate Inquiry cases
      .addCase(initiateInquiryThunk.pending, state => {
        state.initiateInquiryInProgress = true;
        state.initiateInquiryError = null;
      })
      .addCase(initiateInquiryThunk.fulfilled, state => {
        state.initiateInquiryInProgress = false;
      })
      .addCase(initiateInquiryThunk.rejected, (state, action) => {
        state.initiateInquiryInProgress = false;
        state.initiateInquiryError = action.payload;
      });
  },
});

// Export the action creators
export const { setInitialValues } = checkoutPageSlice.actions;

// Export the reducer
export default checkoutPageSlice.reducer;