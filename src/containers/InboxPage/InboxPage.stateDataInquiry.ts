import { CONDITIONAL_RESOLVER_WILDCARD, ConditionalResolver } from '../../transactions/transaction';

interface InquiryProcessInfo {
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
export const getStateDataForInquiryProcess = (
  txInfo: TxInfo,
  processInfo: ProcessInfo
): InquiryProcessInfo => {
  const { transactionRole } = txInfo;
  const { processName, processState, states } = processInfo;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  // Handle null processState by returning default values
  if (!processState) {
    return { processName, processState: '', actionNeeded: false, isFinal: false } as InquiryProcessInfo;
  }

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.FREE_INQUIRY, _], () => {
      return { processName, processState, actionNeeded: true } as InquiryProcessInfo;
    })
    .default(() => {
      // Default values for other states
      return { processName, processState } as InquiryProcessInfo;
    })
    .resolve();
};