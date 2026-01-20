import Decimal from 'decimal.js';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { daysBetween, getStartOf } from './dates';
import { LISTING_STATE_PUBLISHED, TIME_SLOT_TIME } from './types';
import { TX_TRANSITION_ACTOR_CUSTOMER, getProcess } from '../transactions/transaction';

const { UUID, Money } = sdkTypes;
const processTransitions = getProcess('default-purchase')?.transitions;

// Type definitions for test data
interface BookingAttributes {
  start?: Date;
  end?: Date;
  displayStart?: Date;
  displayEnd?: Date;
  [key: string]: unknown;
}

interface Booking {
  id: unknown;
  type: string;
  attributes: BookingAttributes;
}

interface StripeAccountAttributes {
  stripeAccountId?: string;
  [key: string]: unknown;
}

interface StripeAccount {
  id: unknown;
  type: string;
  attributes: StripeAccountAttributes;
}

interface Profile {
  displayName: string;
  abbreviatedName: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
}

interface UserAttributes {
  banned?: boolean;
  deleted?: boolean;
  profile?: Profile;
  email?: string;
  emailVerified?: boolean;
  state?: string;
  [key: string]: unknown;
}

interface User {
  id: unknown;
  type: string;
  attributes: UserAttributes;
}

interface EffectivePermissionSet {
  id: unknown;
  attributes: {
    initiateTransactions: string;
    postListings: string;
    read: string;
  };
}

interface CurrentUser extends User {
  effectivePermissionSet?: EffectivePermissionSet;
}

interface ImageVariant {
  name: string;
  height: number;
  width: number;
  url: string;
}

interface ImageAttributes {
  variants: {
    square?: ImageVariant;
    square2x?: ImageVariant;
    [key: string]: ImageVariant | undefined;
  };
}

interface Image {
  id: unknown;
  type: string;
  attributes: ImageAttributes;
}

interface LatLngObject {
  lat: number;
  lng: number;
}

interface AvailabilityPlanEntry {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  seats: number;
}

interface AvailabilityPlan {
  type: string;
  timezone: string;
  entries?: AvailabilityPlanEntry[];
}

interface ListingAttributes {
  title?: string;
  description?: string;
  geolocation?: LatLngObject;
  deleted?: boolean;
  state?: string;
  price?: { amount: number; currency: string };
  availabilityPlan?: AvailabilityPlan;
  publicData?: Record<string, unknown>;
  [key: string]: unknown;
}

interface Listing {
  id: unknown;
  type: string;
  attributes: ListingAttributes;
}

interface StockAttributes {
  quantity?: number;
  [key: string]: unknown;
}

interface Stock {
  id: unknown;
  type: string;
  attributes: StockAttributes;
}

interface TxTransition {
  createdAt: Date;
  by: string;
  transition: string;
  [key: string]: unknown;
}

interface LineItem {
  code: string;
  includeFor: string[];
  quantity?: Decimal;
  unitPrice?: { amount: number; currency: string };
  lineTotal?: { amount: number; currency: string };
  reversal?: boolean;
}

interface TransactionAttributes {
  createdAt: Date;
  processName: string;
  processVersion?: number;
  lastTransitionedAt: Date;
  lastTransition: string;
  payinTotal?: { amount: number; currency: string };
  payoutTotal?: { amount: number; currency: string };
  transitions: TxTransition[];
  lineItems?: LineItem[];
}

interface Transaction {
  id: unknown;
  type: string;
  attributes: TransactionAttributes;
  booking?: Booking | null;
  listing?: Listing | null;
  customer?: User | null;
  provider?: User | null;
  reviews?: unknown[];
}

interface MessageAttributes {
  createdAt: Date;
  content: string;
  [key: string]: unknown;
}

interface Message {
  id: unknown;
  type: string;
  attributes: MessageAttributes;
}

interface ReviewAttributes {
  createdAt: Date;
  content: string;
  rating: number;
  state: string;
  type: string;
  [key: string]: unknown;
}

interface Review {
  id: unknown;
  attributes: ReviewAttributes;
}

interface TimeSlotAttributes {
  start: Date;
  end: Date;
  type: string;
}

interface TimeSlot {
  id: unknown;
  type: string;
  attributes: TimeSlotAttributes;
}

interface CurrencyConfig {
  style: string;
  currency: string;
  currencyDisplay: string;
  useGrouping: boolean;
  minimumFractionDigits: number;
  maximumFractionDigits: number;
}

interface Intl {
  formatDate: (date: Date) => string;
  formatDateTimeRange: (start: Date, end: Date) => string;
  formatMessage: (msg: { id: string }) => string;
  formatNumber: (num: number) => string;
  formatPlural: (val: unknown) => unknown;
  formatRelativeTime: (val: unknown) => unknown;
  formatTime: (date: Date) => string;
  now: () => number;
  messages: Record<string, unknown>;
}

interface FormProps {
  anyTouched: boolean;
  asyncValidating: boolean;
  dirty: boolean;
  form: string;
  invalid: boolean;
  pristine: boolean;
  clearSubmit: () => void;
  touch: () => void;
  untouch: () => void;
  submit: () => void;
  reset: () => void;
  resetSection: () => void;
  initialize: () => void;
  handleSubmit: () => void;
  destroy: () => void;
  clearAsyncError: () => void;
  clearFields: () => void;
  clearSubmitErrors: () => void;
  change: () => void;
  blur: () => void;
  autofill: () => void;
  asyncValidate: () => void;
  valid: boolean;
  submitSucceeded: boolean;
  submitFailed: boolean;
  submitting: boolean;
  pure: boolean;
  initialized: boolean;
}

interface Viewport {
  width: number;
  height: number;
}

interface CreateTransactionOptions {
  id: string;
  processName?: string;
  processVersion?: number;
  lastTransition?: string;
  total?: { amount: number; currency: string };
  commission?: { amount: number; currency: string };
  booking?: Booking | null;
  listing?: Listing | null;
  customer?: User | null;
  provider?: User | null;
  reviews?: unknown[];
  lastTransitionedAt?: Date;
  transitions?: TxTransition[];
  lineItems?: LineItem[];
}

// Create a booking that conforms to the util/types booking schema
export const createBooking = (id: string, attributes: BookingAttributes = {}): Booking => {
  const start = attributes.start || new Date(Date.UTC(2017, 5, 10));
  const end = attributes.end || new Date(Date.UTC(2017, 5, 10));
  return {
    id: new UUID(id),
    type: 'booking',
    attributes: {
      start,
      displayStart: start,
      end,
      displayEnd: end,
      ...attributes,
    },
  };
};

// Create a stripeAccount that conforms to the util/types stripeAccount schema
export const createStripeAccount = (id: string, attributes: StripeAccountAttributes = {}): StripeAccount => ({
  id: new UUID(id),
  type: 'stripeAccount',
  attributes: {
    stripeAccountId: 'acc_testiaccountid',
    ...attributes,
  },
});

// Create a user that conforms to the util/types user schema
export const createUser = (id: string, attributes: UserAttributes = {}): User => ({
  id: new UUID(id),
  type: 'user',
  attributes: {
    banned: false,
    deleted: false,
    profile: {
      displayName: `${id} display name`,
      abbreviatedName: 'TT',
    },
    ...attributes,
  },
});

// Create a user that conforms to the util/types currentUser schema
export const createCurrentUser = (
  id: string,
  attributes: UserAttributes = {},
  includes: Record<string, unknown> = {}
): CurrentUser => ({
  id: new UUID(id),
  type: 'currentUser',
  attributes: {
    banned: false,
    deleted: false,
    email: `${id}@example.com`,
    emailVerified: true,
    profile: {
      firstName: `${id} first name`,
      lastName: `${id} last name`,
      displayName: `${id} display name`,
      abbreviatedName: `${id} abbreviated name`,
    },
    state: 'active',
    ...attributes,
  },
  effectivePermissionSet: {
    id: new UUID('test-effectivePermissionSet'),
    attributes: {
      initiateTransactions: 'permission/allow',
      postListings: 'permission/allow',
      read: 'permission/allow',
    },
  },
  ...includes,
});

// Create a user that conforms to the util/types user schema
export const createImage = (id: string): Image => ({
  id: new UUID(id),
  type: 'image',
  attributes: {
    variants: {
      // TODO: add all possible variants here
      square: {
        name: 'square',
        height: 408,
        width: 408,
        url: 'https://picsum.photos/408/408/',
      },
      square2x: {
        name: 'square2x',
        height: 816,
        width: 816,
        url: 'https://picsum.photos/816/816/',
      },
    },
  },
});

// Create a user that conforms to the util/types listing schema
export const createListing = (
  id: string,
  attributes: ListingAttributes = {},
  includes: Record<string, unknown> = {}
): Listing => ({
  id: new UUID(id),
  type: 'listing',
  attributes: {
    title: `${id} title`,
    description: `${id} description`,
    geolocation: { lat: 40, lng: 60 },
    deleted: false,
    state: LISTING_STATE_PUBLISHED,
    price: new Money(5500, 'USD'),
    availabilityPlan: {
      type: 'availability-plan/time',
      timezone: 'Etc/UTC',
    },
    publicData: {},
    ...attributes,
  },
  ...includes,
});

// Create a user that conforms to the util/types ownListing schema
export const createOwnListing = (
  id: string,
  attributes: ListingAttributes = {},
  includes: Record<string, unknown> = {}
): Listing => ({
  id: new UUID(id),
  type: 'ownListing',
  attributes: {
    title: `${id} title`,
    description: `${id} description`,
    geolocation: { lat: 40, lng: 60 },
    deleted: false,
    state: LISTING_STATE_PUBLISHED,
    price: new Money(5500, 'USD'),
    availabilityPlan: {
      type: 'availability-plan/time',
      timezone: 'Etc/UTC',
      entries: [
        { dayOfWeek: 'mon', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'tue', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'wed', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'thu', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'fri', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'sat', startTime: '00:00', endTime: '00:00', seats: 1 },
        { dayOfWeek: 'sun', startTime: '00:00', endTime: '00:00', seats: 1 },
      ],
    },
    publicData: {},
    ...attributes,
  },
  ...includes,
});

export const createStock = (id: string, attributes: StockAttributes = {}): Stock => {
  return {
    id: new UUID(id),
    type: 'stock',
    attributes: {
      quantity: 10,
      ...attributes,
    },
  };
};

export const createTxTransition = (options: Partial<TxTransition> = {}): TxTransition => {
  return {
    createdAt: new Date(Date.UTC(2017, 4, 1)),
    by: TX_TRANSITION_ACTOR_CUSTOMER,
    transition: processTransitions.REQUEST_PAYMENT,
    ...options,
  };
};

export const createTransaction = (options: CreateTransactionOptions): Transaction => {
  const {
    id,
    processName = 'default-purchase',
    processVersion = 1,
    lastTransition = processTransitions.CONFIRM_PAYMENT,
    total = new Money(1000, 'USD'),
    commission = new Money(100, 'USD'),
    booking = null,
    listing = null,
    customer = null,
    provider = null,
    reviews = [],
    lastTransitionedAt = new Date(Date.UTC(2017, 5, 1)),
    transitions = [
      createTxTransition({
        createdAt: new Date(Date.UTC(2017, 4, 1)),
        by: TX_TRANSITION_ACTOR_CUSTOMER,
        transition: processTransitions.REQUEST_PAYMENT,
      }),
      createTxTransition({
        createdAt: new Date(Date.UTC(2017, 4, 1, 0, 0, 1)),
        by: TX_TRANSITION_ACTOR_CUSTOMER,
        transition: processTransitions.CONFIRM_PAYMENT,
      }),
    ],
    lineItems: lineItemsParam,
  } = options;

  const dayCount = booking && booking.attributes.start && booking.attributes.end
    ? daysBetween(booking.attributes.start, booking.attributes.end)
    : 1;
  const lineItems = lineItemsParam
    ? lineItemsParam
    : [
        {
          code: 'line-item/item',
          includeFor: ['customer', 'provider'],
          quantity: new Decimal(dayCount),
          unitPrice: new Money(total.amount / dayCount, total.currency),
          lineTotal: total,
          reversal: false,
        },
        {
          code: 'line-item/provider-commission',
          includeFor: ['provider'],
          unitPrice: new Money(commission.amount * -1, commission.currency),
          lineTotal: new Money(commission.amount * -1, commission.currency),
          reversal: false,
        },
      ];

  return {
    id: new UUID(id),
    type: 'transaction',
    attributes: {
      createdAt: new Date(Date.UTC(2017, 4, 1)),
      processName,
      processVersion,
      lastTransitionedAt,
      lastTransition,
      payinTotal: total,
      payoutTotal: new Money(total.amount - commission.amount, total.currency),
      transitions,
      lineItems,
    },
    booking,
    listing,
    customer,
    provider,
    reviews,
  };
};

export const createMessage = (
  id: string,
  attributes: Partial<MessageAttributes> = {},
  includes: Record<string, unknown> = {}
): Message => {
  return {
    id: new UUID(id),
    type: 'message',
    attributes: {
      createdAt: attributes.createdAt || new Date(Date.UTC(2017, 10, 9, 8, 12)),
      content: attributes.content || `Message ${id}\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.`,
    },
    ...includes,
  };
};

export const createReview = (
  id: string,
  attributes: Partial<ReviewAttributes> = {},
  includes: Record<string, unknown> = {}
): Review => {
  return {
    id: new UUID(id),
    attributes: {
      createdAt: attributes.createdAt || new Date(),
      content: attributes.content ||
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      rating: attributes.rating ?? 3,
      state: attributes.state || 'public',
      type: attributes.type || 'ofProvider',
    },
    ...includes,
  };
};

/**
 * Creates an array of time slot objects.
 *
 * @param startDate date when the time slots start
 * @param numberOfDays number of time slots to create
 *
 * @return array of time slots
 */
export const createTimeSlots = (startDate: Date, numberOfDays: number): TimeSlot[] => {
  return Array.from({ length: numberOfDays }, (v, i) => i).map(i => {
    return {
      id: new UUID(String(i)),
      type: 'timeSlot',
      attributes: {
        start: getStartOf(startDate, 'day', 'Etc/UTC', i, 'days'),
        end: getStartOf(startDate, 'day', 'Etc/UTC', i + 1, 'days'),
        type: TIME_SLOT_TIME,
      },
    };
  });
};

// Default config for currency formatting in tests and examples.
export const currencyConfig: CurrencyConfig = {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'symbol',
  useGrouping: true,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

const pad = (num: number): string => {
  return num >= 0 && num < 10 ? `0${num}` : `${num}`;
};

// Create fake Internalization object to help with shallow rendering.
export const fakeIntl: Intl = {
  formatDate: (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
  formatDateTimeRange: (start: Date, end: Date) =>
    `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-${pad(
      start.getUTCDate()
    )} - ${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`,
  formatMessage: (msg: { id: string }) => msg.id,
  formatNumber: (d: number) => `${d}`,
  formatPlural: (d: unknown) => d,
  formatRelativeTime: (d: unknown) => d,
  formatTime: (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  now: () => Date.UTC(2017, 10, 23, 12, 59),
  messages: {},
};

const noop = () => null;

export const fakeFormProps: FormProps = {
  anyTouched: false,
  asyncValidating: false,
  dirty: false,
  form: 'fakeTestForm',
  invalid: false,
  pristine: true,
  clearSubmit: noop,
  touch: noop,
  untouch: noop,
  submit: noop,
  reset: noop,
  resetSection: noop,
  initialize: noop,
  handleSubmit: noop,
  destroy: noop,
  clearAsyncError: noop,
  clearFields: noop,
  clearSubmitErrors: noop,
  change: noop,
  blur: noop,
  autofill: noop,
  asyncValidate: noop,
  valid: true,
  submitSucceeded: false,
  submitFailed: false,
  submitting: false,
  pure: true,
  initialized: true,
};

// Create fake viewport to help with shallow rendering
export const fakeViewport: Viewport = {
  width: 2100,
  height: 1339,
};
