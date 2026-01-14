import React, { useEffect, useState } from 'react';
import { compose } from 'redux';
import { connect } from 'react-redux';
import { useHistory } from 'react-router-dom';
import { useIntl } from 'react-intl';
import type { User, Transaction } from '@vansite/ts-sharetribe-flex-sdk';

// Import contexts and util modules
import { useConfiguration } from '../../context/configurationContext';
import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { userDisplayNameAsString } from '../../util/data';
import {
  NO_ACCESS_PAGE_INITIATE_TRANSACTIONS,
  NO_ACCESS_PAGE_USER_PENDING_APPROVAL,
} from '../../util/urlHelpers';
import { hasPermissionToInitiateTransactions, isUserAuthorized } from '../../util/userHelpers';
import { isErrorNoPermissionForInitiateTransactions } from '../../util/errors';
import {
  INQUIRY_PROCESS_NAME,
  REQUEST,
  resolveLatestProcessName,
} from '../../transactions/transaction';
import { requireListingImage } from '../../util/configHelpers';

// Import global thunk functions
import { isScrollingDisabled } from '../../ducks/ui.duck';
import { confirmCardPayment, retrievePaymentIntent } from '../../ducks/stripe.duck';
import { savePaymentMethod } from '../../ducks/paymentMethods.duck';

// Import shared components
import { NamedRedirect, Page, TopbarSimplified } from '../../components';

// Session helpers file needs to be imported before CheckoutPageWithPayment and CheckoutPageWithInquiryProcess
import { storeData, clearData, handlePageData } from './CheckoutPageSessionHelpers';

// Import modules from this directory
import {
  initiateOrder,
  setInitialValues,
  speculateTransaction,
  stripeCustomer,
  confirmPayment,
  sendMessage,
  initiateInquiryWithoutPayment,
} from './CheckoutPage.duck';

import CheckoutPageWithPayment, {
  loadInitialDataForStripePayments,
} from './CheckoutPageWithPayment';
import CheckoutPageWithInquiryProcess from './CheckoutPageWithInquiryProcess';

type OrderData = any;

interface CheckoutPageProps {
  currentUser?: User | null;
  params: any;
  scrollingDisabled: boolean;
  speculateTransactionInProgress: boolean;
  speculateTransactionError?: any;
  speculatedTransaction?: any;
  transaction?: Transaction | null;
  listing?: any;
  initiateInquiryError?: any;
  initiateOrderError?: any;
  confirmPaymentError?: any;
  confirmCardPaymentError?: any;
  paymentIntent?: any;
  retrievePaymentIntentError?: any;
  stripeCustomerFetched: boolean;
  orderData?: OrderData | null;
  isClockInSync?: boolean;

  // Dispatch props
  dispatch?: any;
  fetchSpeculatedTransaction: (params: any, processAlias: string, txId: string, transitionName: string, isPrivileged: boolean) => void;
  fetchStripeCustomer: () => void;
  onInquiryWithoutPayment: (params: any, processAlias: string, transitionName: string) => void;
  onInitiateOrder: (params: any, processAlias: string, transactionId: string, transitionName: string, isPrivileged: boolean) => void;
  onRetrievePaymentIntent: (params: any) => void;
  onConfirmCardPayment: (params: any) => void;
  onConfirmPayment: (transactionId: string, transitionName: string, transitionParams: any) => void;
  onSendMessage: (params: any) => void;
  onSavePaymentMethod: (stripeCustomer: any, stripePaymentMethodId: string) => void;
}

interface PageData {
  transaction?: Transaction;
  listing?: any;
  orderData?: OrderData | null;
}

const STORAGE_KEY = 'CheckoutPage';

const onSubmitCallback = () => {
  clearData(STORAGE_KEY);
};

const getProcessName = (pageData?: PageData): string | null => {
  const { transaction, listing } = pageData || {};
  const processName = transaction?.id
    ? transaction?.attributes?.processName
    : listing?.id
    ? listing?.attributes?.publicData?.transactionProcessAlias?.split('/')[0]
    : null;
  return resolveLatestProcessName(processName);
};

const EnhancedCheckoutPage: React.FC<CheckoutPageProps> = props => {
  const [pageData, setPageData] = useState<PageData>({});
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const config = useConfiguration() as any;
  const routeConfiguration = useRouteConfiguration() ?? [];
  const intl = useIntl();
  const history = useHistory();

  useEffect(() => {
    const {
      currentUser,
      orderData,
      listing,
      transaction,
      fetchSpeculatedTransaction,
      fetchStripeCustomer,
    } = props;
    const initialData = { orderData, listing, transaction };
    const data = handlePageData(initialData as any, STORAGE_KEY, history as any);
    setPageData(data as any || {});
    setIsDataLoaded(true);

    // Do not fetch extra data if user is not active (E.g. they are in pending-approval state.)
    if (isUserAuthorized(currentUser as any)) {
      // This is for processes using payments with Stripe integration
      if (getProcessName(data as any) !== INQUIRY_PROCESS_NAME) {
        // Fetch StripeCustomer and speculateTransition for transactions that include Stripe payments
        loadInitialDataForStripePayments({
          pageData: data as any || {},
          fetchSpeculatedTransaction,
          fetchStripeCustomer,
          config,
        });
      }
    }
  }, [props.currentUser, props.orderData, props.listing, props.transaction]);

  const {
    currentUser,
    params,
    scrollingDisabled,
    speculateTransactionInProgress,
    onInquiryWithoutPayment,
    initiateOrderError,
  } = props;
  const processName = getProcessName(pageData);
  const isInquiryProcess = processName === INQUIRY_PROCESS_NAME;

  // Handle redirection to ListingPage, if this is own listing or if required data is not available
  const listing = pageData?.listing;
  const unitType = listing?.attributes?.publicData?.unitType;
  const isRequest = unitType === REQUEST;
  const isOwnListing = currentUser?.id && listing?.author?.id?.uuid === currentUser?.id?.uuid;
  const hasRequiredData = !!(listing?.id && listing?.author?.id && processName);
  const shouldRedirect = isDataLoaded && !(hasRequiredData && (!isOwnListing || isRequest));
  const shouldRedirectUnathorizedUser = isDataLoaded && !isUserAuthorized(currentUser as any);
  // Redirect if the user has no transaction rights
  const shouldRedirectNoTransactionRightsUser =
    isDataLoaded &&
    // - either when they first arrive on the checkout page
    (!hasPermissionToInitiateTransactions(currentUser as any) ||
      // - or when they are sending the order (if the operator removed transaction rights
      // when they were already on the checkout page and the user has not refreshed the page)
      isErrorNoPermissionForInitiateTransactions(initiateOrderError));

  // Redirect back to ListingPage if data is missing.
  // Redirection must happen before any data format error is thrown (e.g. wrong currency)
  if (shouldRedirect) {
    // eslint-disable-next-line no-console
    console.error('Missing or invalid data for checkout, redirecting back to listing page.', {
      listing,
    });
    return <NamedRedirect name="ListingPage" params={params} />;
    // Redirect to NoAccessPage if access rights are missing
  } else if (shouldRedirectUnathorizedUser) {
    return (
      <NamedRedirect
        name="NoAccessPage"
        params={{ missingAccessRight: NO_ACCESS_PAGE_USER_PENDING_APPROVAL }}
      />
    );
  } else if (shouldRedirectNoTransactionRightsUser) {
    return (
      <NamedRedirect
        name="NoAccessPage"
        params={{ missingAccessRight: NO_ACCESS_PAGE_INITIATE_TRANSACTIONS }}
      />
    );
  }

  const validListingTypes = config.listing.listingTypes;
  const foundListingTypeConfig = validListingTypes.find(
    (conf: any) => conf.listingType === listing?.attributes?.publicData?.listingType
  );
  const showListingImage = requireListingImage(foundListingTypeConfig);

  const listingTitle = listing?.attributes?.title;
  const authorDisplayName = userDisplayNameAsString(listing?.author, '');
  const title = processName
    ? String(intl.formatMessage(
        { id: `CheckoutPage.${processName}.title` },
        { listingTitle, authorDisplayName }
      ) || '')
    : 'Checkout page is loading data';

  return processName && isInquiryProcess ? (
    <CheckoutPageWithInquiryProcess
      config={config}
      routeConfiguration={routeConfiguration}
      intl={intl}
      history={history}
      processName={processName}
      pageData={pageData}
      listingTitle={listingTitle}
      title={title}
      onSubmitCallback={onSubmitCallback}
      showListingImage={showListingImage}
      {...props}
    />
  ) : processName && !isInquiryProcess && !speculateTransactionInProgress ? (
    <CheckoutPageWithPayment
      config={config}
      routeConfiguration={routeConfiguration}
      intl={intl}
      history={history}
      processName={processName}
      sessionStorageKey={STORAGE_KEY}
      pageData={pageData}
      setPageData={setPageData}
      listingTitle={listingTitle}
      title={title}
      onSubmitCallback={onSubmitCallback}
      showListingImage={showListingImage}
      {...props}
    />
  ) : (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
    </Page>
  );
};

const mapStateToProps = (state: any) => {
  const {
    listing,
    orderData,
    stripeCustomerFetched,
    speculateTransactionInProgress,
    speculateTransactionError,
    speculatedTransaction,
    isClockInSync,
    transaction,
    initiateInquiryError,
    initiateOrderError,
    confirmPaymentError,
  } = state.CheckoutPage;
  const { currentUser } = state.user;
  const { confirmCardPaymentError, paymentIntent, retrievePaymentIntentError } = state.stripe;
  return {
    scrollingDisabled: isScrollingDisabled(state),
    currentUser,
    stripeCustomerFetched,
    orderData,
    speculateTransactionInProgress,
    speculateTransactionError,
    speculatedTransaction,
    isClockInSync,
    transaction,
    listing,
    initiateInquiryError,
    initiateOrderError,
    confirmCardPaymentError,
    confirmPaymentError,
    paymentIntent,
    retrievePaymentIntentError,
  };
};

const mapDispatchToProps = (dispatch: any) => ({
  dispatch,
  fetchSpeculatedTransaction: (params: any, processAlias: string, txId: string, transitionName: string, isPrivileged: boolean) =>
    dispatch(speculateTransaction(params, transitionName, isPrivileged, processAlias, txId)),
  fetchStripeCustomer: () => dispatch(stripeCustomer()),
  onInquiryWithoutPayment: (params: any, processAlias: string, transitionName: string) =>
    dispatch(initiateInquiryWithoutPayment(params, processAlias, transitionName)),
  onInitiateOrder: (params: any, processAlias: string, transactionId: string, transitionName: string, isPrivileged: boolean) =>
    dispatch(initiateOrder(params, transitionName, isPrivileged, processAlias, transactionId)),
  onRetrievePaymentIntent: (params: any) => dispatch(retrievePaymentIntent(params)),
  onConfirmCardPayment: (params: any) => dispatch(confirmCardPayment(params)),
  onConfirmPayment: (transactionId: string, transitionName: string, transitionParams: any) =>
    dispatch(confirmPayment(transactionId, transitionName, transitionParams)),
  onSendMessage: (params: any) => dispatch(sendMessage(params)),
  onSavePaymentMethod: (stripeCustomer: any, stripePaymentMethodId: string) =>
    dispatch(savePaymentMethod(stripeCustomer, stripePaymentMethodId)),
});

const CheckoutPage = compose(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(EnhancedCheckoutPage) as any;

CheckoutPage.setInitialValues = (initialValues: any, saveToSessionStorage: boolean = false) => {
  if (saveToSessionStorage) {
    const { listing, orderData } = initialValues;
    storeData(orderData, listing, null, STORAGE_KEY);
  }

  return setInitialValues(initialValues);
};

CheckoutPage.displayName = 'CheckoutPage';

export default CheckoutPage;