import { bool, shape, string } from 'prop-types';
import {
  BOOKING_PROCESS_NAME,
  INQUIRY_PROCESS_NAME,
  PURCHASE_PROCESS_NAME,
  NEGOTIATION_PROCESS_NAME,
  resolveLatestProcessName,
  getProcess,
} from '../../transactions/transaction';

import { getStateDataForBookingProcess } from './InboxPage.stateDataBooking';
import { getStateDataForInquiryProcess } from './InboxPage.stateDataInquiry';
import { getStateDataForPurchaseProcess } from './InboxPage.stateDataPurchase';
import { getStateDataForNegotiationProcess } from './InboxPage.stateDataNegotiation';

export const stateDataShape = shape({
  processName: string.isRequired,
  processState: string.isRequired,
  actionNeeded: bool,
  isFinal: bool,
  isSaleNotification: bool,
});

interface StateDataParams {
  transaction: any;
  transactionRole?: string;
  intl?: any;
}

interface ProcessInfo {
  processName: string;
  processState: string | null;
  states: any;
}

// Translated name of the state of the given transaction
export const getStateData = (params: StateDataParams) => {
  const { transaction } = params;
  const processName = resolveLatestProcessName(transaction?.attributes?.processName);
  const process = getProcess(processName);

  const processInfo = (): ProcessInfo => {
    const { getState, states } = process;
    const processState = getState(transaction);
    return {
      processName,
      processState,
      states,
    };
  };

  const txInfo = {
    transactionRole: params.transactionRole || '',
  };

  if (processName === PURCHASE_PROCESS_NAME) {
    return getStateDataForPurchaseProcess(txInfo as any, processInfo());
  } else if (processName === BOOKING_PROCESS_NAME) {
    return getStateDataForBookingProcess(txInfo as any, processInfo());
  } else if (processName === INQUIRY_PROCESS_NAME) {
    return getStateDataForInquiryProcess(txInfo as any, processInfo());
  } else if (processName === NEGOTIATION_PROCESS_NAME) {
    return getStateDataForNegotiationProcess(txInfo as any, processInfo());
  } else {
    return {} as any;
  }
};