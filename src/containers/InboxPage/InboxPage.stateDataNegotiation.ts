import {
  TX_TRANSITION_ACTOR_CUSTOMER as CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER as PROVIDER,
  CONDITIONAL_RESOLVER_WILDCARD,
  ConditionalResolver,
} from '../../transactions/transaction';

interface NegotiationProcessInfo {
  processName: string;
  processState: string;
  actionNeeded?: boolean;
  isFinal?: boolean;
  isSaleNotification?: boolean;
}

interface TxInfo {
  transactionRole: string;
}

interface ProcessInfo {
  processName: string;
  processState: string | null;
  states: any;
}

// Get UI data mapped to specific transaction state & role
export const getStateDataForNegotiationProcess = (
  txInfo: TxInfo,
  processInfo: ProcessInfo
): NegotiationProcessInfo => {
  const { transactionRole } = txInfo;
  const { processName, processState, states } = processInfo;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  // Handle null processState by returning default values
  if (!processState) {
    return { processName, processState: '', actionNeeded: false, isFinal: false } as NegotiationProcessInfo;
  }

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.INQUIRY, _], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.REQUEST_REJECTED, _], () => {
      return { processName, processState, isFinal: true } as NegotiationProcessInfo;
    })
    .cond([states.OFFER_PENDING, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.OFFER_REJECTED, _], () => {
      return { processName, processState, isFinal: true } as NegotiationProcessInfo;
    })
    .cond([states.OFFER_ACCEPTED, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.CANCELED, _], () => {
      return { processName, processState, isFinal: true } as NegotiationProcessInfo;
    })
    .cond([states.EXPIRED, _], () => {
      return { processName, processState, isFinal: true } as NegotiationProcessInfo;
    })
    .cond([states.DELIVERED, _], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.CHANGES_REQUESTED, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.REVIEWED_BY_PROVIDER, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.REVIEWED_BY_CUSTOMER, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as NegotiationProcessInfo;
    })
    .cond([states.REVIEWED, _], () => {
      return { processName, processState, isFinal: true } as NegotiationProcessInfo;
    })
    .default(() => {
      // Default values for other states
      return { processName, processState } as NegotiationProcessInfo;
    })
    .resolve();
};