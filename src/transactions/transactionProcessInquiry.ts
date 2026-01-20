/**
 * Transaction process graph for inquiries:
 *   - default-inquiry
 */

/**
 * Transitions
 */

export const transitions = {
  REQUEST_PAYMENT: 'transition/request-payment',
  REQUEST_PAYMENT_AFTER_INQUIRY: 'transition/request-payment-after-inquiry',
  INQUIRE: 'transition/inquire',
} as const;

export type Transition = typeof transitions[keyof typeof transitions];

/**
 * States
 */

export const states = {
  INITIAL: 'initial',
  INQUIRY: 'inquiry',
  PENDING_PAYMENT: 'pending-payment',
} as const;

/**
 * Graph
 */

export const graph = {
  id: 'default-inquiry/release-1',
  initial: states.INITIAL,
  states: {
    [states.INITIAL]: {
      on: {
        [transitions.INQUIRE]: states.INQUIRY,
        [transitions.REQUEST_PAYMENT]: states.PENDING_PAYMENT,
      },
    },
    [states.INQUIRY]: {
      on: {
        [transitions.REQUEST_PAYMENT_AFTER_INQUIRY]: states.PENDING_PAYMENT,
      },
    },
    [states.PENDING_PAYMENT]: {},
  },
} as const;

export const isRelevantPastTransition = (transition: string): boolean => {
  return false;
};

export const isCustomerReview = (transition: string): boolean => {
  return false;
};

export const isProviderReview = (transition: string): boolean => {
  return false;
};

export const isPrivileged = (transition: string): boolean => {
  return [transitions.REQUEST_PAYMENT, transitions.REQUEST_PAYMENT_AFTER_INQUIRY].includes(
    transition as any
  );
};

export const isCompleted = (transition: string): boolean => {
  return false;
};

export const isRefunded = (transition: string): boolean => {
  return false;
};

export const statesNeedingProviderAttention: string[] = [];
