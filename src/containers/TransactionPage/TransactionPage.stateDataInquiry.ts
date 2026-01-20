import { CONDITIONAL_RESOLVER_WILDCARD, ConditionalResolver } from '../../transactions/transaction';

interface TxInfo {
  transactionRole: string;
  [key: string]: any;
}

interface ProcessInfo {
  processName: string;
  processState: string;
  states: any;
  [key: string]: any;
}

// Get UI data mapped to specific transaction state & role
export const getStateDataForInquiryProcess = (txInfo: TxInfo, processInfo: ProcessInfo): any => {
  const { transactionRole } = txInfo;
  const { processName, processState, states } = processInfo;
  const _ = CONDITIONAL_RESOLVER_WILDCARD;

  return new ConditionalResolver([processState, transactionRole])
    .cond([states.FREE_INQUIRY, _], () => {
      return { processName, processState, showDetailCardHeadings: true };
    })
    .default(() => {
      // Default values for other states
      return { processName, processState, showDetailCardHeadings: true };
    })
    .resolve();
};
