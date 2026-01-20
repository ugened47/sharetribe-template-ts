// Import contexts and util modules
import { findRouteByRouteName } from '../../util/routes';
import { ensureStripeCustomer, ensureTransaction } from '../../util/data';
import { minutesBetween } from '../../util/dates';
import { formatMoney } from '../../util/currency';
import { NEGOTIATION_PROCESS_NAME, resolveLatestProcessName } from '../../transactions/transaction';
import type { ListingType, MergedConfig } from '../../util/configHelpers';
import { Money } from '../../util/sdkLoader';
import { storeData } from './CheckoutPageSessionHelpers';

interface ListingTypeConfig {
  listingType: string;
  transactionType?: {
    process?: string;
    alias?: string;
    unitType?: string;
    [key: string]: unknown;
  };
}

interface Transaction {
  id: string;
  attributes: {
    payinTotal?: InstanceType<typeof Money>;
    lastTransitionedAt?: string;
    protectedData?: {
      stripePaymentIntents?: unknown;
    };
    state?: string;
    lastTransition?: string;
  };
}

interface FormValues {
  name?: string;
  addressLine1?: string;
  addressLine2?: string;
  postal?: string;
  city?: string;
  state?: string;
  country?: string;
  saveAfterOnetimePayment?: any;
  recipientName?: string;
  recipientPhoneNumber?: string;
  recipientAddressLine1?: string;
  recipientAddressLine2?: string;
  recipientPostal?: string;
  recipientCity?: string;
  recipientState?: string;
  recipientCountry?: string;
}

interface OrderParams {
  [key: string]: any;
}

interface ExtraPaymentParams {
  hasPaymentIntentUserActionsDone?: boolean;
  isPaymentFlowUseSavedCard?: boolean;
  isPaymentFlowPayAndSaveCard?: boolean;
  message?: string;
  onConfirmCardPayment?: Function;
  onConfirmPayment?: Function;
  onInitiateOrder?: Function;
  onSavePaymentMethod?: Function;
  onSendMessage?: Function;
  pageData?: any;
  paymentIntent?: any;
  process?: any;
  setPageData?: Function;
  sessionStorageKey?: string;
  storeData?: Function;
  stripeCustomer?: any;
  stripePaymentMethodId?: string;
  stripe?: any;
  card?: any;
  billingDetails?: any;
}

interface PageData {
  orderData?: any;
  listing?: any;
  transaction?: Transaction;
}

/**
 * Extract relevant transaction type data from listing type
 * Note: this is saved to protectedData of the transaction entity
 *       therefore, we don't need the process name (nor alias)
 *
 * @param {Object} listingType
 * @param {String} unitTypeInPublicData
 * @param {Object} config
 * @returns object containing unitType etc. - or an empty object.
 */
export const getTransactionTypeData = (
  listingType: string,
  unitTypeInPublicData: string,
  config: MergedConfig
): Record<string, unknown> => {
  const listingTypeConfig = config.listing?.listingTypes?.find(
    (lt: ListingType) => lt.listingType === listingType
  );
  const { process, alias, unitType, ...rest } = listingTypeConfig?.transactionType || {};
  // Note: we want to rely on unitType written in public data of the listing entity.
  //       The listingType configuration might have changed on the fly.
  return unitTypeInPublicData ? { unitType: unitTypeInPublicData, ...rest } : {};
};

/**
 * This just makes it easier to transfrom bookingDates object if needed
 * (or manibulate bookingStart and bookingEnd)
 *
 * @param {Object} bookingDates
 * @returns object containing bookingDates or an empty object.
 */
export const bookingDatesMaybe = (bookingDates: any): Record<string, any> => {
  return bookingDates ? { bookingDates } : {};
};

/**
 * Construct billing details (JSON-like object) for the Stripe API
 *
 * @param {Object} formValues object containing name, addressLine1, addressLine2, postal, city, state, country
 * @param {Object} currentUser
 * @returns Object that contains name, email and potentially address data for the Stripe API
 */
export const getBillingDetails = (formValues: FormValues, currentUser: any): Record<string, any> => {
  const { name, addressLine1, addressLine2, postal, city, state, country } = formValues;

  // Billing address is recommended.
  // However, let's not assume that <StripePaymentAddress> data is among formValues.
  // Read more about this from Stripe's docs
  // https://stripe.com/docs/stripe-js/reference#stripe-handle-card-payment-no-element
  const addressMaybe =
    addressLine1 && postal
      ? {
          address: {
            city: city,
            country: country,
            line1: addressLine1,
            line2: addressLine2,
            postal_code: postal,
            state: state,
          },
        }
      : {};
  return {
    name,
    email: currentUser?.attributes?.email,
    ...addressMaybe,
  };
};

/**
 * Get formatted total price (payinTotal)
 *
 * @param {Object} transaction
 * @param {Object} intl
 * @returns formatted money as a string.
 */
export const getFormattedTotalPrice = (transaction: Transaction, intl: any): string => {
  const totalPrice = transaction.attributes.payinTotal;
  if (!totalPrice) {
    return '';
  }
  return formatMoney(intl, totalPrice);
};

/**
 * Construct shipping details (JSON-like object)
 *
 * @param {Object} formValues object containing saveAfterOnetimePayment, recipientName,
 * recipientPhoneNumber, recipientAddressLine1, recipientAddressLine2, recipientPostal,
 * recipientCity, recipientState, and recipientCountry.
 * @returns shippingDetails object containing name, phoneNumber and address
 */
export const getShippingDetailsMaybe = (formValues: FormValues): Record<string, any> => {
  const {
    saveAfterOnetimePayment: saveAfterOnetimePaymentRaw,
    recipientName,
    recipientPhoneNumber,
    recipientAddressLine1,
    recipientAddressLine2,
    recipientPostal,
    recipientCity,
    recipientState,
    recipientCountry,
  } = formValues;

  return recipientName && recipientAddressLine1 && recipientPostal
    ? {
        shippingDetails: {
          name: recipientName,
          phoneNumber: recipientPhoneNumber,
          address: {
            city: recipientCity,
            country: recipientCountry,
            line1: recipientAddressLine1,
            line2: recipientAddressLine2,
            postalCode: recipientPostal,
            state: recipientState,
          },
        },
      }
    : {};
};

/**
 * Check if the default payment method exists for the currentUser
 * @param {Boolean} stripeCustomerFetched
 * @param {Object} currentUser
 * @returns true if default payment method has been set
 */
export const hasDefaultPaymentMethod = (stripeCustomerFetched: boolean, currentUser: any): boolean =>
  !!(
    stripeCustomerFetched &&
    currentUser?.stripeCustomer?.attributes?.stripeCustomerId &&
    currentUser?.stripeCustomer?.defaultPaymentMethod?.id
  );

/**
 * Check if payment is expired (PAYMENT_EXPIRED state) or if payment has passed 15 minute treshold from PENDING_PAYMENT
 *
 * @param {Object} existingTransaction
 * @param {Object} process
 * @returns true if payment has expired.
 */
export const hasPaymentExpired = (
  existingTransaction: Transaction,
  process: any,
  isClockInSync: boolean
): boolean => {
  const state = process.getState(existingTransaction);
  return state === process.states.PAYMENT_EXPIRED
    ? true
    : state === process.states.PENDING_PAYMENT && isClockInSync
    ? minutesBetween(new Date(existingTransaction.attributes.lastTransitionedAt as string), new Date()) >= 15
    : false;
};

/**
 * Check if the transaction has passed PENDING_PAYMENT state (assumes that process has that state)
 * @param {Object} tx
 * @param {Object} process
 * @returns true if the transaction has passed that state
 */
export const hasTransactionPassedPendingPayment = (tx: Transaction, process: any): boolean => {
  return process.hasPassedState(process.states.PENDING_PAYMENT, tx);
};

const persistTransaction = (
  order: Transaction,
  pageData: PageData,
  storeData: Function,
  setPageData: Function,
  sessionStorageKey: string
) => {
  // Store the returned transaction (order)
  if (order?.id) {
    // Store order.
    const { orderData, listing } = pageData;
    storeData(orderData, listing, order, sessionStorageKey);
    setPageData({ ...pageData, transaction: order });
  }
};

/**
 * Create call sequence for checkout with Stripe PaymentIntents.
 *
 * @param {Object} orderParams contains params for the initial order itself
 * @param {Object} extraPaymentParams contains extra params needed by one of the following calls in the checkout sequence
 * @returns Promise that goes through each step in the checkout sequence.
 */
export const processCheckoutWithPayment = (orderParams: OrderParams, extraPaymentParams: ExtraPaymentParams) => {
  const {
    hasPaymentIntentUserActionsDone,
    isPaymentFlowUseSavedCard,
    isPaymentFlowPayAndSaveCard,
    message,
    onConfirmCardPayment,
    onConfirmPayment,
    onInitiateOrder,
    onSavePaymentMethod,
    onSendMessage,
    pageData,
    paymentIntent,
    process,
    setPageData,
    sessionStorageKey,
    storeData,
    stripeCustomer,
    stripePaymentMethodId,
    stripe,
    card,
    billingDetails,
  } = extraPaymentParams;
  const storedTx = ensureTransaction(pageData.transaction);

  const ensuredStripeCustomer = ensureStripeCustomer(stripeCustomer);
  const processAlias = pageData?.listing?.attributes?.publicData?.transactionProcessAlias;

  let createdPaymentIntent: any = null;

  ////////////////////////////////////////////////
  // Step 1: initiate order                     //
  // by requesting payment from Marketplace API //
  ////////////////////////////////////////////////
  const fnRequestPayment = (fnParams: any) => {
    // fnParams should be { listingId, deliveryMethod?, quantity?, bookingDates?, paymentMethod?.setupPaymentMethodForSaving?, protectedData }
    const hasPaymentIntents = (storedTx.attributes as any)?.protectedData?.stripePaymentIntents;

    const isOfferPendingInNegotiationProcess =
      resolveLatestProcessName(processAlias?.split('/')[0]) === NEGOTIATION_PROCESS_NAME &&
      (storedTx.attributes as any)?.state === `state/${(process as any).states.OFFER_PENDING}`;

    const requestTransition =
      (storedTx?.attributes as any)?.lastTransition === (process as any).transitions.INQUIRE
        ? (process as any).transitions.REQUEST_PAYMENT_AFTER_INQUIRY
        : isOfferPendingInNegotiationProcess
        ? (process as any).transitions.REQUEST_PAYMENT_TO_ACCEPT_OFFER
        : (process as any).transitions.REQUEST_PAYMENT;
    const isPrivileged = (process as any).isPrivileged(requestTransition);

    // If paymentIntent exists, order has been initiated previously.
    const orderPromise = hasPaymentIntents
      ? Promise.resolve(storedTx)
      : (onInitiateOrder && onInitiateOrder(fnParams, processAlias, storedTx.id, requestTransition, isPrivileged));

    if (orderPromise && typeof orderPromise.then === 'function') {
      orderPromise.then((order: Transaction) => {
        // Store the returned transaction (order)
        if (storeData) {
          persistTransaction(order, pageData, storeData as any, setPageData as any, sessionStorageKey as any);
        }
      });
    }

    return orderPromise || Promise.resolve(storedTx);
  };

  //////////////////////////////////
  // Step 2: pay using Stripe SDK //
  //////////////////////////////////
  const fnConfirmCardPayment = (fnParams: any) => {
    // fnParams should be returned transaction entity
    const order = fnParams;

    const hasPaymentIntents = (order?.attributes as any)?.protectedData?.stripePaymentIntents;
    if (!hasPaymentIntents) {
      throw new Error(
        `Missing StripePaymentIntents key in transaction's protectedData. Check that your transaction process is configured to use payment intents.`
      );
    }

    const { stripePaymentIntentClientSecret } = hasPaymentIntents
      ? (order.attributes as any).protectedData.stripePaymentIntents.default
      : null;

    const paymentParams = !isPaymentFlowUseSavedCard
      ? {
          payment_method: {
            billing_details: billingDetails,
            card: card,
          },
        }
      : { payment_method: stripePaymentMethodId };

    const params = {
      stripePaymentIntentClientSecret,
      orderId: order?.id,
      stripe,
      paymentParams,
    };

    return hasPaymentIntentUserActionsDone
      ? Promise.resolve({ transactionId: order?.id, paymentIntent })
      : (onConfirmCardPayment && onConfirmCardPayment(params));
  };

  ///////////////////////////////////////////////////
  // Step 3: complete order                        //
  // by confirming payment against Marketplace API //
  ///////////////////////////////////////////////////
  const fnConfirmPayment = (fnParams: any) => {
    // fnParams should contain { paymentIntent, transactionId } returned in step 2
    // Remember the created PaymentIntent for step 5
    createdPaymentIntent = fnParams.paymentIntent;
    const transactionId = fnParams.transactionId;
    const transitionName = (process as any).transitions.CONFIRM_PAYMENT;
    const isTransitionedAlready = (storedTx?.attributes as any)?.lastTransition === transitionName;
    const orderPromise = isTransitionedAlready
      ? Promise.resolve(storedTx)
      : (onConfirmPayment && onConfirmPayment(transactionId, transitionName, {}));

    if (orderPromise && typeof orderPromise.then === 'function') {
      orderPromise.then((order: Transaction) => {
        // Store the returned transaction (order)
        if (storeData) {
          persistTransaction(order, pageData, storeData as any, setPageData as any, sessionStorageKey as any);
        }
      });
    }

    return orderPromise || Promise.resolve(storedTx);
  };

  //////////////////////////////////
  // Step 4: send initial message //
  //////////////////////////////////
  const fnSendMessage = (fnParams: any) => {
    const orderId = fnParams?.id;
    return (onSendMessage && onSendMessage({ id: orderId, message }));
  };

  //////////////////////////////////////////////////////////
  // Step 5: optionally save card as defaultPaymentMethod //
  //////////////////////////////////////////////////////////
  const fnSavePaymentMethod = (fnParams: any) => {
    const pi = createdPaymentIntent || paymentIntent;

    if (isPaymentFlowPayAndSaveCard && pi && onSavePaymentMethod) {
      return onSavePaymentMethod(ensuredStripeCustomer, (pi as any).payment_method)
        .then((response: any) => {
          if (response.errors) {
            return { ...fnParams, paymentMethodSaved: false };
          }
          return { ...fnParams, paymentMethodSaved: true };
        })
        .catch(() => {
          // Real error cases are catched already in paymentMethods page.
          return { ...fnParams, paymentMethodSaved: false };
        });
    } else {
      return Promise.resolve({ ...fnParams, paymentMethodSaved: true });
    }
  };

  // Here we create promise calls in sequence
  // This is pretty much the same as:
  // fnRequestPayment({...initialParams})
  //   .then(result => fnConfirmCardPayment({...result}))
  //   .then(result => fnConfirmPayment({...result}))
  const applyAsync = (acc: Promise<any>, val: (x: any) => Promise<any>) => acc.then(val);
  const composeAsync = (...funcs: ((x: any) => Promise<any>)[]) => (x: any) => funcs.reduce(applyAsync, Promise.resolve(x));
  const handlePaymentIntentCreation = composeAsync(
    fnRequestPayment,
    fnConfirmCardPayment,
    fnConfirmPayment,
    fnSendMessage,
    fnSavePaymentMethod
  );

  return handlePaymentIntentCreation(orderParams);
};

/**
 * Initialize OrderDetailsPage with given initialValues.
 *
 * @param {Object} initialValues
 * @param {Object} routes
 * @param {Function} dispatch
 */
export const setOrderPageInitialValues = (initialValues: any, routes: any[], dispatch: Function) => {
  const OrderPage = findRouteByRouteName('OrderDetailsPage', routes);

  // Transaction is already created, but if the initial message
  // sending failed, we tell it to the OrderDetailsPage.
  dispatch(OrderPage.setInitialValues(initialValues));
};