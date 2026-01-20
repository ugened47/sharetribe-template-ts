import {
  TX_TRANSITION_ACTOR_CUSTOMER as CUSTOMER,
  TX_TRANSITION_ACTOR_PROVIDER as PROVIDER,
  CONDITIONAL_RESOLVER_WILDCARD,
  ConditionalResolver,
} from '../../transactions/transaction';

interface PurchaseProcessInfo {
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
export const getStateDataForPurchaseProcess = (
  txInfo: TxInfo,
  processInfo: ProcessInfo
): PurchaseProcessInfo => {
  const { transactionRole } = txInfo;
  const { processName, processState, states } = processInfo;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  // Handle null processState by returning default values
  if (!processState) {
    return { processName, processState: '', actionNeeded: false, isFinal: false } as PurchaseProcessInfo;
  }

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.INQUIRY, _], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.PENDING_PAYMENT, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.PENDING_PAYMENT, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.CANCELED, _], () => {
      return { processName, processState, isFinal: true } as PurchaseProcessInfo;
    })
    .cond([states.PURCHASED, PROVIDER], () => {
      return { processName, processState, actionNeeded: true, isSaleNotification: true } as PurchaseProcessInfo;
    })
    .cond([states.DELIVERED, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.DISPUTED, _], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.COMPLETED, _], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.REVIEWED_BY_PROVIDER, CUSTOMER], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.REVIEWED_BY_CUSTOMER, PROVIDER], () => {
      return { processName, processState, actionNeeded: true } as PurchaseProcessInfo;
    })
    .cond([states.REVIEWED, _], () => {
      return { processName, processState, isFinal: true } as PurchaseProcessInfo;
    })
    .default(() => {
      // Default values for other states
      return { processName, processState } as PurchaseProcessInfo;
    })
    .resolve();
};