/**
 * CheckoutPage starts payment process and therefore it will get data from ListingPage
 * (booking dates, listing data, and all the other data that affects to booking decision).
 * This data is saved to Session Store which only exists while the browsing session exists -
 * e.g. tab is open. (Session Store is not related to session cookies.)
 */
import reduce from 'lodash/reduce';
import Decimal from 'decimal.js';

import { isAfterDate, subtractTime } from '../../util/dates';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import Sdk from '@vansite/ts-sharetribe-flex-sdk';
import { getProcess } from '../../transactions/transaction';
import { Transaction, Listing } from '@vansite/ts-sharetribe-flex-sdk';
import OrderData from '@vansite/ts-sharetribe-flex-sdk';
type OrderDataType = any;

const { UUID, Money } = sdkTypes;

// Validate that given 'obj' has all the keys of defined by validPropTypes parameter
// and values must pass related test-value-format function.
interface ValidPropTypes {
  [key: string]: (value: any) => boolean;
}

const validateProperties = (obj: any, validPropTypes: ValidPropTypes): boolean => {
  return reduce(
    Object.entries(validPropTypes),
    (acc, [prop, fn]) => {
      if (Object.prototype.hasOwnProperty.call(obj, prop) && fn(obj[prop])) {
        return acc;
      }
      return false;
    },
    true
  );
};

interface BookingDates {
  bookingStart: Date;
  bookingEnd: Date;
  [key: string]: any;
}

// Validate content of booking dates object received from SessionStore
export const isValidBookingDates = (bookingDates: any): boolean => {
  const props: ValidPropTypes = {
    bookingStart: (d) => d instanceof Date,
    bookingEnd: (d) => d instanceof Date,
  };
  return validateProperties(bookingDates, props);
};

interface ListingAttributes {
  publicData?: {
    unitType?: string;
    [key: string]: any;
  };
  price?: any;
  [key: string]: any;
}

interface ListingType {
  id: any;
  attributes: ListingAttributes;
  [key: string]: any;
}

// Validate content of listing object received from SessionStore.
// Currently only id & attributes.price are needed.
export const isValidListing = (listing: any): boolean => {
  const { unitType } = listing?.attributes?.publicData || {};
  const isNegotiation = ['request', 'offer'].includes(unitType);
  const props: ValidPropTypes = {
    id: (id) => true,
    attributes: (v: any) => {
      return (
        typeof v === 'object' && (isNegotiation || (!isNegotiation && v.price))
      );
    },
  };
  return validateProperties(listing, props);
};

interface TransactionAttributes {
  processName?: string;
  lastTransition?: string;
  [key: string]: any;
}

interface TransactionType {
  id: any;
  type: string;
  attributes: TransactionAttributes;
  [key: string]: any;
}

// Validate content of an transaction received from SessionStore.
// An id is required and the last transition needs to be one of the known transitions
export const isValidTransaction = (transaction: any): boolean => {
  let process: any = null;
  try {
    const processName = transaction?.attributes?.processName;
    process = getProcess(processName);
  } catch (e) {
    console.error(
      'Transaction, found from sessionStorage, was following unsupported transaction process.'
    );
    return false;
  }

  const props: ValidPropTypes = {
    id: (id) => id instanceof (UUID as any),
    type: (type) => type === 'transaction',
    attributes: (v: any) => {
      return typeof v === 'object' && Object.values((process as any).transitions).includes(v.lastTransition);
    },
  };
  return validateProperties(transaction, props);
};

interface StoredData {
  orderData: OrderDataType;
  listing: ListingType;
  transaction: TransactionType | null;
  storedAt: Date;
  [key: string]: any;
}

// Stores given bookinData, listing and transaction to sessionStorage
export const storeData = (
  orderData: OrderDataType,
  listing: ListingType,
  transaction: TransactionType | null,
  storageKey: string
): void => {
  if (window && window.sessionStorage && listing && orderData) {
    const data: StoredData = {
      orderData,
      listing,
      transaction,
      storedAt: new Date(),
    };

    const replacer = function(this: any, k: string, v: any) {
      if (this[k] instanceof Date) {
        return { date: v, _serializedType: 'SerializableDate' };
      }
      if (this[k] instanceof Decimal) {
        return { decimal: v, _serializedType: 'SerializableDecimal' };
      }
      return (sdkTypes as any).replacer(k, v);
    };

    const storableData = JSON.stringify(data, replacer);
    window.sessionStorage.setItem(storageKey, storableData);
  }
};

// Get stored data
export const storedData = (storageKey: string): { orderData?: OrderDataType; listing?: ListingType; transaction?: TransactionType } => {
  if (window && window.sessionStorage) {
    const checkoutPageData = window.sessionStorage.getItem(storageKey);

    const reviver = (k: string, v: any) => {
      if (v && typeof v === 'object' && v._serializedType === 'SerializableDate') {
        // Dates are expected to be stored as:
        // { date: new Date(), _serializedType: 'SerializableDate' }
        return new Date(v.date);
      } else if (v && typeof v === 'object' && v._serializedType === 'SerializableDecimal') {
        // Decimals are expected to be stored as:
        // { decimal: v, _serializedType: 'SerializableDecimal' }
        return new Decimal(v.decimal);
      }
      return (sdkTypes as any).reviver(k, v);
    };

    // Note: orderData may contain bookingDates if booking process is used.
    const { orderData, listing, transaction, storedAt } = checkoutPageData
      ? JSON.parse(checkoutPageData, reviver)
      : { orderData: null, listing: null, transaction: null, storedAt: null };

    const bookingDates = orderData?.bookingDates as BookingDates | undefined;
    const isPotentiallyIncludedBookingDatesValid = bookingDates
      ? isValidBookingDates(bookingDates)
      : true;

    // If sessionStore contains freshly saved data (max 1 day old), use it
    const isFreshlySaved = storedAt
      ? isAfterDate(storedAt, subtractTime(new Date(), 1, 'days'))
      : false;

    // resolve transaction as valid if it is missing
    const isTransactionValid = !!transaction ? isValidTransaction(transaction) : true;

    const isStoredDataValid =
      isFreshlySaved &&
      isPotentiallyIncludedBookingDatesValid &&
      isValidListing(listing) &&
      isTransactionValid;

    if (isStoredDataValid) {
      return { orderData, listing, transaction };
    }
  }
  return {};
};

export const clearData = (storageKey: string): void => {
  if (window && window.sessionStorage) {
    window.sessionStorage.removeItem(storageKey);
  }
};

interface PageDataParams {
  orderData: OrderDataType;
  listing: ListingType;
  transaction: TransactionType | null;
}

interface HistoryObject {
  action: 'POP' | 'PUSH' | 'REPLACE';
  pushState?: (data: any, title?: string, url?: string) => void;
  replaceState?: (data: any, title?: string, url?: string) => void;
  go?: (delta?: number) => void;
  back?: () => void;
  forward?: () => void;
  [key: string]: any;
}

/**
 * Save page data to sessionstorage if the data is passed through navigation
 *
 * @param {Object} pageData an object containing orderData, listing and transaction entities.
 * @param {String} storageKey key for the sessionStorage
 * @param {Object} history navigation related object with pushState action
 * @returns pageData
 */
export const handlePageData = (
  { orderData, listing, transaction }: PageDataParams,
  storageKey: string,
  history: HistoryObject
): { orderData?: OrderDataType; listing?: ListingType; transaction?: TransactionType | null } => {
  // Browser's back navigation should not rewrite data in session store.
  // Action is 'POP' on both history.back() and page refresh cases.
  // Action is 'PUSH' when user has directed through a link
  // Action is 'REPLACE' when user has directed through login/signup process
  const hasNavigatedThroughLink = history.action === 'PUSH' || history.action === 'REPLACE';

  const hasDataInProps = !!(orderData && listing && hasNavigatedThroughLink);
  if (hasDataInProps) {
    // Store data only if data is passed through props and user has navigated through a link.
    storeData(orderData, listing, transaction, storageKey);
  }

  // NOTE: stored data can be empty if user has already successfully completed transaction.
  const pageData = hasDataInProps ? { orderData, listing, transaction } : storedData(storageKey);
  return pageData;
};