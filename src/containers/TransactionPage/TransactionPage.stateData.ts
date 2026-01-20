import { bool, func, oneOf, shape, string } from 'prop-types';
import {
  BOOKING_PROCESS_NAME,
  INQUIRY_PROCESS_NAME,
  PURCHASE_PROCESS_NAME,
  NEGOTIATION_PROCESS_NAME,
  resolveLatestProcessName,
} from '../../transactions/transaction';
import { getStateDataForBookingProcess } from './TransactionPage.stateDataBooking';
import { getStateDataForInquiryProcess } from './TransactionPage.stateDataInquiry';
import { getStateDataForPurchaseProcess } from './TransactionPage.stateDataPurchase';
import { getStateDataForNegotiationProcess } from './TransactionPage.stateDataNegotiation';

export interface StateData {
  processName: string;
  processState: string;
  primaryButtonProps?: any;
  secondaryButtonProps?: any;
  tertiaryButtonProps?: any;
  showActionButtons?: boolean;
  showDetailCardHeadings?: boolean;
  showDispute?: boolean;
  showOrderPanel?: boolean;
  showReviewAsFirstLink?: boolean;
  showReviewAsSecondLink?: boolean;
  showReviews?: boolean;
  showBreakDown?: boolean;
  showExtraInfo?: boolean;
  isPendingPayment?: boolean;
  transitionMessages?: any[];
}

const errorShape = shape({
  type: oneOf(['error']).isRequired,
  name: string.isRequired,
  message: string,
});

const actionButtonsShape = shape({
  inProgress: bool,
  error: errorShape,
  onAction: func.isRequired,
  buttonText: string,
  errorText: string,
});

export const stateDataShape = shape({
  processName: string.isRequired,
  processState: string.isRequired,
  primaryButtonProps: actionButtonsShape,
  secondaryButtonProps: actionButtonsShape,
  tertiaryButtonProps: actionButtonsShape,
  showActionButtons: bool,
  showDetailCardHeadings: bool,
  showDispute: bool,
  showOrderPanel: bool,
  showReviewAsFirstLink: bool,
  showReviewAsSecondLink: bool,
  showReviews: bool,
});

// Transitions are following process.edn format: "transition/my-transtion-name"
// This extracts the 'my-transtion-name' string if namespace exists
const getTransitionKey = (transitionName: string): string => {
  if (!transitionName) return '';
  const [nameSpace, transitionKey] = transitionName.split('/');
  return transitionKey || transitionName;
};

// Action button prop for the TransactionPanel
interface GetActionButtonPropsParams {
  processName: string;
  transitionName: string;
  inProgress: boolean;
  transitionError: any;
  onAction: () => void;
  transactionRole: string;
  actionButtonTranslationId?: string;
  actionButtonTranslationErrorId?: string;
  intl: any;
  [key: string]: any;
}

const getActionButtonPropsMaybe = (
  params: GetActionButtonPropsParams,
  onlyForRole: string = 'both'
) => {
  const {
    processName,
    transitionName,
    inProgress,
    transitionError,
    onAction,
    transactionRole,
    actionButtonTranslationId,
    actionButtonTranslationErrorId,
    intl,
    ...extraParams
  } = params;
  const transitionKey = getTransitionKey(transitionName);

  // If there's no transition key, return empty props
  if (!transitionKey) {
    return onlyForRole === 'both' || onlyForRole === transactionRole
      ? {
          inProgress,
          error: transitionError,
          onAction,
          ...extraParams,
        }
      : {};
  }

  const actionButtonTrId =
    actionButtonTranslationId ||
    `TransactionPage.${processName}.${transactionRole}.transition-${transitionKey}.actionButton`;

  const isPastNegotiationOffersInvalidError =
    transitionError?.statusText === 'Past negotiation offers are invalid';
  const actionButtonTrErrorId = isPastNegotiationOffersInvalidError
    ? `TransactionPage.${processName}.actionError.pastNegotiationOffersInvalid`
    : actionButtonTranslationErrorId ||
      `TransactionPage.${processName}.${transactionRole}.transition-${transitionKey}.actionError`;

  return onlyForRole === 'both' || onlyForRole === transactionRole
    ? {
        inProgress,
        error: transitionError,
        onAction,
        buttonText: intl.formatMessage({ id: actionButtonTrId }),
        errorText: intl.formatMessage({ id: actionButtonTrErrorId }),
        ...extraParams,
      }
    : {};
};

interface GetStateDataParams {
  transaction: any;
  transactionRole: string;
  intl: any;
  transitionInProgress: string | null;
  transitionError: any;
  onTransition: (txId: any, transitionName: string, params?: any) => Promise<any>;
  sendReviewInProgress: boolean;
  sendReviewError: any;
  onOpenReviewModal: () => void;
  [key: string]: any;
}

interface ProcessInfo {
  processName: string;
  processState: string;
  states: any;
  transitions: any;
  isCustomer: boolean;
  actionButtonProps: (transitionName: string, forRole: string, extra?: any) => any;
  leaveReviewProps: any;
}

export const getStateData = (params: GetStateDataParams, process: any): any => {
  const {
    transaction,
    transactionRole,
    intl,
    transitionInProgress,
    transitionError,
    onTransition,
    sendReviewInProgress,
    sendReviewError,
    onOpenReviewModal,
    //onOpenRequestChangesModal,
    //onOpenMakeCounterOfferModal,
    //onCheckoutRedirect,
    //onMakeOfferFromRequest,
  } = params;
  const isCustomer = transactionRole === 'customer';
  const processName = resolveLatestProcessName(transaction?.attributes?.processName);

  const getActionButtonProps = (
    transitionName: string,
    forRole: string,
    extra: any = {}
  ): any => {
    const { orderData, ...rest } = extra;
    const params = orderData ? { orderData } : {};
    return getActionButtonPropsMaybe(
      {
        processName,
        transitionName,
        transactionRole,
        intl,
        inProgress: transitionInProgress === transitionName,
        transitionError,
        onAction: () => onTransition(transaction?.id, transitionName, params),
        ...rest,
      },
      forRole
    );
  };

  const getLeaveReviewProps = getActionButtonPropsMaybe({
    processName,
    transitionName: 'leaveReview',
    transactionRole,
    intl,
    inProgress: sendReviewInProgress,
    transitionError: sendReviewError,
    onAction: onOpenReviewModal,
    actionButtonTranslationId: 'TransactionPage.leaveReview.actionButton',
    actionButtonTranslationErrorId: 'TransactionPage.leaveReview.actionError',
  });

  const processInfo = (): ProcessInfo => {
    const { getState, states, transitions } = process;
    const processState = getState(transaction);
    return {
      processName,
      processState,
      states,
      transitions,
      isCustomer,
      actionButtonProps: getActionButtonProps,
      leaveReviewProps: getLeaveReviewProps,
    };
  };

  if (processName === PURCHASE_PROCESS_NAME) {
    return getStateDataForPurchaseProcess(params, processInfo());
  } else if (processName === BOOKING_PROCESS_NAME) {
    return getStateDataForBookingProcess(params, processInfo());
  } else if (processName === INQUIRY_PROCESS_NAME) {
    return getStateDataForInquiryProcess(params, processInfo());
  } else if (processName === NEGOTIATION_PROCESS_NAME) {
    return getStateDataForNegotiationProcess(params, processInfo());
  } else {
    return {};
  }
};
