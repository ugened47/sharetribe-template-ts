import React, { useState } from 'react';
import { compose } from 'redux';
import { connect } from 'react-redux';
import { useHistory } from 'react-router-dom';
import { useIntl } from 'react-intl';

// Import contexts and util modules
import type { UUID } from '@vansite/ts-sharetribe-flex-sdk';
import { sdkTypes, type Listing, type User } from '@vansite/ts-sharetribe-flex-sdk';
import type { Money } from '../../util/sdkLoader';
import { useConfiguration } from '../../context/configurationContext';
import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { userDisplayNameAsString } from '../../util/data';
import { isErrorNoPermissionForInitiateTransactions } from '../../util/errors';
import {
  NO_ACCESS_PAGE_INITIATE_TRANSACTIONS,
  NO_ACCESS_PAGE_USER_PENDING_APPROVAL,
} from '../../util/urlHelpers';
import { hasPermissionToInitiateTransactions, isUserAuthorized } from '../../util/userHelpers';
import { displayPrice } from '../../util/configHelpers';
import { pathByRouteName, RouteConfig } from '../../util/routes';
import {
  NEGOTIATION_PROCESS_NAME,
  resolveLatestProcessName,
} from '../../transactions/transaction';
import { requireListingImage } from '../../util/configHelpers';

// Import global thunk functions
import { getMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import type { RootState } from '../../ducks';

// Import shared components
import { H3, ErrorMessage, NamedRedirect, Page, TopbarSimplified } from '../../components';

// Import modules from this directory
import HeadingDetails from './HeadingDetails';
import DetailsSideCard from './DetailsSideCard/DetailsSideCard';
import MobileListingImage from './MobileListingImage/MobileListingImage';
import LocationDetails from './LocationDetails/LocationDetails';
import RequestQuoteForm from './RequestQuoteForm/RequestQuoteForm';

import { requestQuote } from './RequestQuotePage.duck';

import css from './RequestQuotePage.module.css';

// Configuration is the marketplace config object
interface Configuration {
  marketplaceName?: string;
  currency?: string;
  [key: string]: unknown;
}

const { UUID: UUIDClass } = sdkTypes;

interface PublicData {
  listingType?: string;
  transactionProcessAlias?: string;
  unitType?: string;
  location?: any;
}

interface FormValues {
  customerDefaultMessage?: string;
}

interface RequestQuoteParams {
  listingId: UUID;
  protectedData: {
    customerDefaultMessage?: string;
    unitType?: string;
  };
}

const getProcessName = (listing: Listing | null): string | null => {
  const processName = listing?.id
    ? listing?.attributes?.publicData?.transactionProcessAlias?.split('/')[0]
    : null;
  return resolveLatestProcessName(processName);
};

const getTransactionTypeData = (
  listingType: string | undefined,
  unitTypeInPublicData: string | undefined,
  config: Configuration
): { unitType?: string } => {
  const listingTypes = (config.listing as any).listingTypes || [];
  const listingTypeConfig = listingTypes.find((lt: any) => lt.listingType === listingType);
  const { process, alias, unitType, ...rest } = listingTypeConfig?.transactionType || {};
  // Note: we want to rely on unitType written in public data of the listing entity.
  //       The listingType configuration might have changed on the fly.
  return unitTypeInPublicData ? { unitType: unitTypeInPublicData, ...rest } : {};
};

const handleSubmit = (
  submitting: boolean,
  setSubmitting: (value: boolean) => void,
  props: RequestQuotePageComponentProps
) => (values: FormValues) => {
  if (submitting) {
    return;
  }
  setSubmitting(true);

  const { history, config, routeConfiguration, listing, onRequestQuote, onSubmitCallback } = props;

  const { customerDefaultMessage } = values;

  const publicData = listing?.attributes?.publicData as PublicData | undefined;
  const { listingType, transactionProcessAlias, unitType } = publicData || {};

  // These are the inquiry parameters for the (one and only) transition
  const requestQuoteParams: RequestQuoteParams = {
    listingId: listing?.id as UUID,
    protectedData: {
      ...(customerDefaultMessage ? { customerDefaultMessage } : {}),
      ...getTransactionTypeData(listingType, unitType, config),
    },
  };

  // This makes a single transition directly to the API endpoint
  // (unlike in the payment-related processes, where call is proxied through the server to make privileged transition)
  onRequestQuote(requestQuoteParams, transactionProcessAlias || '')
    .then((transaction: any) => {
      setSubmitting(false);
      onSubmitCallback();

      const transactionPage = 'OrderDetailsPage';
      const txDetailsPath = pathByRouteName(transactionPage, routeConfiguration, {
        id: transaction?.id?.uuid,
      });

      history.push(txDetailsPath);
    })
    .catch((err: Error) => {
      console.error(err);
      setSubmitting(false);
    });
};

interface RequestQuotePageComponentProps {
  scrollingDisabled: boolean;
  intl: any;
  config: Configuration;
  routeConfiguration: RouteConfig[];
  history: any;
  processName: string | null;
  listing: Listing | null;
  pageTitle: string;
  requestQuoteError?: Error;
  onSubmitCallback: () => void;
  onRequestQuote: (params: any, processAlias: string) => Promise<any>;
}

const RequestQuotePageComponent: React.FC<RequestQuotePageComponentProps> = props => {
  const [submitting, setSubmitting] = useState(false);

  const {
    scrollingDisabled,
    intl,
    config,
    processName,
    listing,
    pageTitle,
    requestQuoteError,
  } = props;

  const onSubmit = handleSubmit(submitting, setSubmitting, props);
  const listingTitle = listing?.attributes?.title || '';
  const { price, publicData } = listing?.attributes || {};
  const firstImage = (listing as any)?.images && (listing as any).images.length > 0 ? (listing as any).images[0] : null;

  const listingType = publicData?.listingType;
  const listingTypeConfigs = (config.listing as any).listingTypes || [];
  const listingTypeConfig = listingTypeConfigs.find((conf: any) => conf.listingType === listingType);
  const showPrice = listingTypeConfig ? displayPrice(listingTypeConfig) : false;
  const showListingImage = requireListingImage(listingTypeConfig);

  return (
    <Page title={pageTitle} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
      <div className={css.contentContainer}>
        <MobileListingImage
          listingTitle={listingTitle}
          author={(listing as any)?.author}
          firstImage={firstImage}
          layoutListingImageConfig={(config.layout as any).listingImage}
          showListingImage={showListingImage}
        />
        <main className={css.orderFormContainer}>
          <div className={css.headingContainer}>
            <H3 as="h1" className={css.heading}>
              {pageTitle}
            </H3>
            <HeadingDetails
              listing={listing}
              listingTitle={listingTitle}
              listingTypeConfig={listingTypeConfig}
              price={price as any | undefined}
              intl={intl}
            />
          </div>

          <LocationDetails
            showLocation={true}
            listingLocation={publicData?.location}
            sectionHeadingClassName={css.locationHeading}
          />

          <section className={css.paymentContainer}>
            <RequestQuoteForm
              intl={intl}
              config={config}
              authorDisplayName={userDisplayNameAsString((listing as any)?.author as { attributes?: { profile?: { displayName?: string } } } | null, '')}
              onSubmit={onSubmit}
              errorMessageComponent={ErrorMessage}
              requestQuoteError={requestQuoteError}
            />
          </section>
        </main>

        <DetailsSideCard
          listing={listing}
          listingTitle={listingTitle}
          author={(listing as any)?.author}
          showListingImage={showListingImage}
          firstImage={firstImage}
          layoutListingImageConfig={(config.layout as any).listingImage}
          processName={processName}
          showPrice={showPrice && !!price}
          intl={intl}
        />
      </div>
    </Page>
  );
};

interface EnhancedRequestQuotePageProps {
  currentUser?: User | null;
  params: { id: string };
  scrollingDisabled: boolean;
  getListing: (id: UUID) => Listing | null;
  getOwnListing: (id: UUID) => Listing | null;
  showListingInProgress: boolean;
  showListingError?: Error;
  requestQuoteInProgress: boolean;
  requestQuoteError?: Error;
  fetchStripeAccountError?: Error;
  stripeAccount?: any;
  stripeAccountFetched: boolean;
  onRequestQuote: (params: RequestQuoteParams, processAlias: string) => Promise<any>;
}

const EnhancedRequestQuotePage: React.FC<EnhancedRequestQuotePageProps> = props => {
  const config = useConfiguration() as any;
  const routeConfiguration = useRouteConfiguration() as RouteConfig[];
  const intl = useIntl();
  const history = useHistory();

  const {
    currentUser,
    params: pathParams,
    scrollingDisabled,
    getListing,
    requestQuoteError,
  } = props;

  const listingId = new UUIDClass(pathParams.id);
  const listing = getListing(listingId);

  const processName = getProcessName(listing);
  const isNegotiationProcess = processName === NEGOTIATION_PROCESS_NAME;

  const isDataLoaded = !!listing;

  // Handle redirection to ListingPage, if user is not authorized (state: 'active')
  const shouldRedirectUnathorizedUser = isDataLoaded && !isUserAuthorized(currentUser as any);
  // Redirect if the user has no transaction rights
  const shouldRedirectNoTransactionRightsUser =
    isDataLoaded &&
    // - either when they first arrive on the RequestQuotePageComponent
    (!hasPermissionToInitiateTransactions(currentUser) ||
      // - or when they are sending the order (if the operator removed transaction rights
      // when they were already on the RequestQuotePageComponent and the user has not refreshed the page)
      isErrorNoPermissionForInitiateTransactions(requestQuoteError ?? null));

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
  const authorDisplayName = userDisplayNameAsString((listing as any)?.author as { attributes?: { profile?: { displayName?: string } } } | null, '');
  const pageTitle = processName
    ? intl.formatMessage({ id: 'RequestQuotePage.heading' }, { listingTitle, authorDisplayName })
    : 'The page is loading data';

  return processName && isNegotiationProcess ? (
    <RequestQuotePageComponent
      config={config}
      routeConfiguration={routeConfiguration}
      intl={intl}
      history={history}
      processName={processName}
      listing={listing}
      pageTitle={pageTitle}
      onSubmitCallback={() => {}}
      {...props}
    />
  ) : (
    <Page title={pageTitle} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
    </Page>
  );
};

interface RequestQuotePageState {
  RequestQuotePage: {
    showListingInProgress: boolean;
    showListingError?: Error;
    requestQuoteInProgress: boolean;
    requestQuoteError?: Error;
  };
  user: {
    currentUser?: User | null;
  };
  stripeConnectAccount: {
    fetchStripeAccountError?: Error;
    stripeAccount?: any;
    stripeAccountFetched: boolean;
  };
}

const mapStateToProps = (state: RootState & RequestQuotePageState) => {
  const {
    showListingInProgress,
    showListingError,
    requestQuoteInProgress,
    requestQuoteError,
  } = state.RequestQuotePage;

  const getListing = (id: UUID): Listing | null => {
    const ref = { id, type: 'listing' as const } as any;
    const listings = getMarketplaceEntities(state, [ref]);
    return listings.length === 1 ? (listings[0] as unknown as Listing) : null;
  };

  const getOwnListing = (id: UUID): Listing | null => {
    const ref = { id, type: 'ownListing' as const } as any;
    const listings = getMarketplaceEntities(state, [ref]);
    return listings.length === 1 ? (listings[0] as unknown as Listing) : null;
  };

  const { currentUser } = state.user;

  const {
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
  } = state.stripeConnectAccount;

  return {
    scrollingDisabled: isScrollingDisabled(state),
    currentUser,
    getListing,
    getOwnListing,
    showListingInProgress,
    showListingError,
    requestQuoteInProgress,
    requestQuoteError,
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
  };
};

const mapDispatchToProps = (dispatch: any) => ({
  onRequestQuote: (params: RequestQuoteParams, processAlias: string) =>
    dispatch(requestQuote(params, processAlias)),
});

const RequestQuotePage = compose(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(EnhancedRequestQuotePage);

export default RequestQuotePage;
