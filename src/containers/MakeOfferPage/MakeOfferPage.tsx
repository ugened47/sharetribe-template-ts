import React, { useState } from 'react';
import { compose } from 'redux';
import { connect, ConnectedProps } from 'react-redux';
import { useHistory } from 'react-router-dom';
import { useIntl, IntlShape } from 'react-intl';

// Import contexts and util modules
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import type { UUID, Money } from '../../util/sdkLoader';
import { useConfiguration } from '../../context/configurationContext';
import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { userDisplayNameAsString } from '../../util/data';
import { isErrorNoPermissionForInitiateTransactions } from '../../util/errors';
import {
  NO_ACCESS_PAGE_INITIATE_TRANSACTIONS,
  NO_ACCESS_PAGE_USER_PENDING_APPROVAL,
  parse,
} from '../../util/urlHelpers';
import { hasPermissionToInitiateTransactions, isUserAuthorized } from '../../util/userHelpers';
import { displayPrice } from '../../util/configHelpers';
import { pathByRouteName } from '../../util/routes';
import {
  NEGOTIATION_PROCESS_NAME,
  REQUEST,
  resolveLatestProcessName,
} from '../../transactions/transaction';
import { requireListingImage } from '../../util/configHelpers';

// Import global thunk functions
import { getMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { isScrollingDisabled } from '../../ducks/ui.duck';

// Import shared components
import { H3, ErrorMessage, NamedRedirect, Page, TopbarSimplified } from '../../components';

// Import modules from this directory
import HeadingDetails from './HeadingDetails';
import DetailsSideCard from './DetailsSideCard/DetailsSideCard';
import MobileListingImage from './MobileListingImage/MobileListingImage';
import LocationDetails from './LocationDetails/LocationDetails';
import MakeOfferForm from './MakeOfferForm/MakeOfferForm';

import { makeOffer } from './MakeOfferPage.duck';

import css from './MakeOfferPage.module.css';

const { UUID: SDKUUID } = sdkTypes;

interface Listing {
  id?: typeof UUID;
  attributes?: {
    title?: string;
    price?: typeof Money;
    publicData?: {
      listingType?: string;
      transactionProcessAlias?: string;
      unitType?: string;
      location?: any;
    };
  };
  author?: {
    id: typeof UUID;
    attributes?: {
      profile?: {
        displayName?: string;
      };
    };
  };
  images?: any[];
}

interface Transaction {
  id: typeof UUID;
  attributes?: {
    processName?: string;
    lastTransition?: string;
  };
}

const getProcessName = (transaction: Transaction | null, listing: Listing | null) => {
  const processName = transaction?.id
    ? transaction?.attributes?.processName
    : listing?.id
    ? listing?.attributes?.publicData?.transactionProcessAlias?.split('/')[0]
    : null;
  return resolveLatestProcessName(processName || '');
};

const getTransactionTypeData = (listingType: string | undefined, unitTypeInPublicData: string | undefined, config: any) => {
  const listingTypeConfig = config.listing.listingTypes.find((lt: any) => lt.listingType === listingType);
  const { process, alias, unitType, ...rest } = listingTypeConfig?.transactionType || {};
  // Note: we want to rely on unitType written in public data of the listing entity.
  //       The listingType configuration might have changed on the fly.
  return unitTypeInPublicData ? { unitType: unitTypeInPublicData, ...rest } : {};
};

interface HandleSubmitProps {
  history: any;
  config: any;
  routeConfiguration: any;
  location: Location;
  listing?: Listing;
  currentUser?: any;
  onMakeOffer: any;
  onSubmitCallback: () => void;
}

const handleSubmit = (
  submitting: boolean,
  setSubmitting: (val: boolean) => void,
  props: HandleSubmitProps
) => (values: any) => {
  if (submitting) {
    return;
  }
  setSubmitting(true);

  const {
    history,
    config,
    routeConfiguration,
    location,
    listing,
    currentUser,
    onMakeOffer,
    onSubmitCallback,
  } = props;

  const searchParams = parse(location.search);
  const transactionId = searchParams.transactionId;

  const { providerDefaultMessage, customerDefaultMessage, quote } = values;

  const { listingType, transactionProcessAlias, unitType } = listing?.attributes?.publicData || {};

  // These are the inquiry parameters for the (one and only) transition
  const makeOfferParams = {
    listingId: listing?.id,
    protectedData: {
      ...(providerDefaultMessage ? { providerDefaultMessage } : {}),
      ...(customerDefaultMessage ? { customerDefaultMessage } : {}),
      ...getTransactionTypeData(listingType, unitType, config),
    },
    offerInSubunits: quote?.amount,
    currency: quote?.currency,
  };
  const isPrivilegedTransition = true;

  // This makes a single transition directly to the API endpoint
  // (unlike in the payment-related processes, where call is proxied through the server to make privileged transition)
  onMakeOffer(makeOfferParams, transactionProcessAlias, transactionId, isPrivilegedTransition)
    .then((transaction: any) => {
      setSubmitting(false);
      onSubmitCallback();

      // Currently, only provider is going to see this page. They should be redirected to the SaleDetailsPage
      // If unitType is 'request', then the author of the listing is 'customer' ('offer' and other unit types are created by provider)
      const isOwnListing = listing?.author?.id === currentUser?.id;
      const isRequest = unitType === REQUEST;
      const isCurrentUserCustomer = isOwnListing && isRequest;
      const transactionPage = isCurrentUserCustomer ? 'OrderDetailsPage' : 'SaleDetailsPage';
      const txDetailsPath = pathByRouteName(transactionPage, routeConfiguration, {
        id: transaction?.id?.uuid,
      });

      history.push(txDetailsPath);
    })
    .catch((err: any) => {
      console.error(err);
      setSubmitting(false);
    });
};

const getStripeAccountData = (account: any) => account?.attributes?.stripeAccountData || null;

// Check if there's requirements on selected type: 'past_due', 'currently_due' etc.
const hasRequirements = (stripeAccountData: any, requirementType: string) =>
  stripeAccountData != null &&
  stripeAccountData.requirements &&
  Array.isArray(stripeAccountData.requirements[requirementType]) &&
  stripeAccountData.requirements[requirementType].length > 0;

interface MakeOfferPageComponentProps {
  scrollingDisabled: boolean;
  intl: IntlShape;
  config: any;
  processName: string;
  currentUser?: any;
  stripeAccount?: any;
  stripeAccountFetched: boolean;
  listing?: Listing;
  pageTitle: string;
  makeOfferError?: any;
  history: any;
  routeConfiguration: any;
  onSubmitCallback: () => void;
}

const MakeOfferPageComponent: React.FC<MakeOfferPageComponentProps> = props => {
  const [submitting, setSubmitting] = useState(false);

  const {
    scrollingDisabled,
    intl,
    config,
    processName,
    currentUser,
    stripeAccount,
    listing,
    pageTitle,
    makeOfferError,
  } = props;

  const onSubmit = handleSubmit(submitting, setSubmitting, props as any);
  const listingTitle = listing?.attributes?.title;
  const { price, publicData } = listing?.attributes || {};
  const firstImage = listing?.images && listing.images.length > 0 ? listing.images[0] : null;

  const listingType = publicData?.listingType;
  const listingTypeConfigs = config.listing.listingTypes;
  const listingTypeConfig = listingTypeConfigs.find((conf: any) => conf.listingType === listingType);
  const showPrice = listingTypeConfig ? displayPrice(listingTypeConfig) : false;
  const showListingImage = listingTypeConfig ? requireListingImage(listingTypeConfig) : false;
  const showLocation = publicData?.unitType !== 'offer';

  const stripeConnected = currentUser?.attributes?.stripeConnected;
  const stripeAccountData = stripeConnected && stripeAccount ? getStripeAccountData(stripeAccount) : null;
  const requirementsMissing =
    stripeAccount &&
    stripeAccountData &&
    (hasRequirements(stripeAccountData, 'past_due') ||
      hasRequirements(stripeAccountData, 'currently_due'));

  return (
    <Page title={pageTitle} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
      <div className={css.contentContainer}>
        <MobileListingImage
          listingTitle={listingTitle || ''}
          author={listing?.author}
          firstImage={firstImage}
          layoutListingImageConfig={config.layout.listingImage}
          showListingImage={showListingImage}
        />
        <main className={css.orderFormContainer}>
          <div className={css.headingContainer}>
            <H3 as="h1" className={css.heading}>
              {pageTitle}
            </H3>
            <HeadingDetails
              listing={listing as any || null}
              listingTitle={listingTitle || ''}
              listingTypeConfig={listingTypeConfig}
              price={price}
              intl={intl}
            />
          </div>

          <LocationDetails
            showLocation={showLocation}
            listingLocation={publicData?.location}
            sectionHeadingClassName={css.locationHeading}
          />

          <section className={css.paymentContainer}>
            <MakeOfferForm
              intl={intl}
              config={config}
              price={price as any}
              stripeConnected={!!stripeConnected && !!stripeAccountData && !requirementsMissing}
              onSubmit={onSubmit}
              errorMessageComponent={ErrorMessage}
              makeOfferError={makeOfferError}
            />
          </section>
        </main>

        <DetailsSideCard
          listing={listing || null}
          listingTitle={listingTitle || ''}
          author={listing?.author}
          showListingImage={showListingImage}
          firstImage={firstImage}
          layoutListingImageConfig={config.layout.listingImage}
          showPrice={showPrice && !!price}
          intl={intl}
        />
      </div>
    </Page>
  );
};

interface EnhancedMakeOfferPageProps {
  currentUser?: any;
  params: {
    id: string;
  };
  location: Location;
  scrollingDisabled: boolean;
  getListing: (id: any) => Listing | null;
  getTransaction: (id: string) => Transaction | null;
  makeOfferError?: any;
}

const EnhancedMakeOfferPage: React.FC<EnhancedMakeOfferPageProps> = props => {
  const config = useConfiguration() as any;
  const routeConfiguration = useRouteConfiguration();
  const intl = useIntl();
  const history = useHistory();

  const {
    currentUser,
    params: pathParams,
    location,
    scrollingDisabled,
    getListing,
    getTransaction,
    makeOfferError,
  } = props;

  const listingId = new SDKUUID(pathParams.id);
  const listing = getListing(listingId as any);
  const searchParams = parse(location.search);
  const transactionId = searchParams.transactionId;
  const transaction = transactionId && typeof transactionId === 'string' ? getTransaction(transactionId) : null;

  const processName = getProcessName(transaction, listing);
  const isNegotiationProcess = processName === NEGOTIATION_PROCESS_NAME;

  const hasTransaction = !!transaction;
  const isDataLoaded = !!listing && (!transactionId || hasTransaction);

  // Handle redirection to ListingPage, if user is not authorized (state: 'active')
  const shouldRedirectUnathorizedUser = isDataLoaded && !isUserAuthorized(currentUser as any);
  // Redirect if the user has no transaction rights
  const shouldRedirectNoTransactionRightsUser =
    isDataLoaded &&
    // - either when they first arrive on the MakeOfferPageComponent
    (!hasPermissionToInitiateTransactions(currentUser) ||
      // - or when they are sending the order (if the operator removed transaction rights
      // when they were already on the MakeOfferPageComponent and the user has not refreshed the page)
      isErrorNoPermissionForInitiateTransactions(makeOfferError));

  if (shouldRedirectUnathorizedUser) {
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

  const listingTitle = listing?.attributes?.title;
  const authorDisplayName = userDisplayNameAsString((listing?.author as any) || null, '');
  const pageTitle = processName
    ? intl.formatMessage(
        { id: `MakeOfferPage.makeOfferTitle` },
        { listingTitle, authorDisplayName }
      )
    : 'The page is loading data';

  return processName && isNegotiationProcess ? (
    <MakeOfferPageComponent
      config={config}
      routeConfiguration={routeConfiguration}
      intl={intl}
      history={history}
      processName={processName}
      listing={listing || undefined}
      pageTitle={pageTitle}
      onSubmitCallback={() => {}}
      currentUser={currentUser}
      stripeAccountFetched={false}
      {...props}
    />
  ) : (
    <Page title={pageTitle} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
    </Page>
  );
};

interface RootState {
  MakeOfferPage: {
    showListingInProgress: boolean;
    showListingError: any;
    makeOfferInProgress: boolean;
    makeOfferError: any;
  };
  user: {
    currentUser: any;
  };
  stripeConnectAccount: {
    fetchStripeAccountError: any;
    stripeAccount: any;
    stripeAccountFetched: boolean;
  };
}

const mapStateToProps = (state: RootState) => {
  const {
    showListingInProgress,
    showListingError,
    makeOfferInProgress,
    makeOfferError,
  } = state.MakeOfferPage;

  const getListing = (id: any): Listing | null => {
    const ref = { id, type: 'listing' } as any;
    const listings = getMarketplaceEntities(state as any, [ref]);
    return listings.length === 1 ? listings[0] : null;
  };

  const getOwnListing = (id: any): Listing | null => {
    const ref = { id, type: 'ownListing' } as any;
    const listings = getMarketplaceEntities(state as any, [ref]);
    return listings.length === 1 ? listings[0] : null;
  };
  const getTransaction = (id: string): Transaction | null => {
    const ref = { id: new SDKUUID(id), type: 'transaction' } as any;
    const transactions = getMarketplaceEntities(state as any, [ref]);
    return transactions.length === 1 ? (transactions[0] as any) : null;
  };

  const { currentUser } = state.user;

  const {
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
  } = state.stripeConnectAccount;

  return {
    scrollingDisabled: isScrollingDisabled(state as any),
    currentUser,
    getListing,
    getOwnListing,
    getTransaction,
    showListingInProgress,
    showListingError,
    makeOfferInProgress,
    makeOfferError,
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
  };
};

const mapDispatchToProps = (dispatch: any) => ({
  onMakeOffer: (params: any, processAlias: string, transactionId: typeof UUID | null, isPrivileged: boolean) =>
    dispatch(makeOffer(params, processAlias, transactionId as any, isPrivileged)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

type PropsFromRedux = ConnectedProps<typeof connector>;

const MakeOfferPage = compose(connector)(EnhancedMakeOfferPage);

export default MakeOfferPage;
