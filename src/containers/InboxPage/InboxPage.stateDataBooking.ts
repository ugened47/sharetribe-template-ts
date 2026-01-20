import {
  TX_TRANSITION_ACTOR_CUSTOMER as CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER as PROVIDER,
  CONDITIONAL_RESOLVER_WILDCARD,
  ConditionalResolver,
} from '../../transactions/transaction';

interface BookingProcessInfo {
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
export const getStateDataForBookingProcess = (
  txInfo: TxInfo,
  processInfo: ProcessInfo
): BookingProcessInfo => {
  const { transactionRole } = txInfo;
  const { processName, processState, states } = processInfo;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  // Handle null processState by returning default values
  if (!processState) {
    return { processName, processState: '', actionNeeded: false, isFinal: false } as BookingProcessInfo;
  }

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.INQUIRY, _], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.PENDING_PAYMENT, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.CANCELED, _], () => {
      return { processName, processState, isFinal: true } as BookingProcessInfo;
    })
    .cond([states.PREAUTHORIZED, PROVIDER], () => {
      return { processName, processState, actionNeeded: true, isSaleNotification: true } as BookingProcessInfo;
    })
    .cond([states.ACCEPTED, _], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.DECLINED, _], () => {
      return { processName, processState, isFinal: true } as BookingProcessInfo;
    })
    .cond([states.EXPIRED, _], () => {
      return { processName, processState, isFinal: true } as BookingProcessInfo;
    })
    .cond([states.DELIVERED, _], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.REVIEWED_BY_PROVIDER, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.REVIEWED_BY_CUSTOMER, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as BookingProcessInfo;
    })
    .cond([states.REVIEWED, _], () => {
      return { processName, processState, isFinal: true } as BookingProcessInfo;
    })
    .default(() => {
      // Default values for other states
      return { processName, processState } as BookingProcessInfo;
    })
    .resolve();
};