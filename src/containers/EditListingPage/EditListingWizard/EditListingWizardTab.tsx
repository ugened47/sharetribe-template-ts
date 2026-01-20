import React from 'react';
import { Helmet } from 'react-helmet-async';

// Import configs and util modules
import {
  LISTING_PAGE_PARAM_TYPE_DRAFT,
  LISTING_PAGE_PARAM_TYPE_NEW,
} from '../../../util/urlHelpers';
import { ensureListing } from '../../../util/data';
import { createResourceLocatorString } from '../../../util/routes';
import { propTypes } from '../../../util/types';

// Import modules from this directory
import EditListingAvailabilityPanel from './EditListingAvailabilityPanel/EditListingAvailabilityPanel';
import EditListingDetailsPanel from './EditListingDetailsPanel/EditListingDetailsPanel';
import EditListingDeliveryPanel from './EditListingDeliveryPanel/EditListingDeliveryPanel';
import EditListingLocationPanel from './EditListingLocationPanel/EditListingLocationPanel';
import EditListingPhotosPanel from './EditListingPhotosPanel/EditListingPhotosPanel';
import EditListingPricingPanel from './EditListingPricingPanel/EditListingPricingPanel';
import EditListingPricingAndStockPanel from './EditListingPricingAndStockPanel/EditListingPricingAndStockPanel';
import EditListingStylePanel from './EditListingStylePanel/EditListingStylePanel';

import css from './EditListingWizardTab.module.css';

export const DETAILS = 'details';
export const PRICING = 'pricing';
export const PRICING_AND_STOCK = 'pricing-and-stock';
export const DELIVERY = 'delivery';
export const LOCATION = 'location';
export const AVAILABILITY = 'availability';
export const PHOTOS = 'photos';
export const STYLE = 'style';

export type TabType =
  | typeof DETAILS
  | typeof PRICING
  | typeof PRICING_AND_STOCK
  | typeof DELIVERY
  | typeof LOCATION
  | typeof AVAILABILITY
  | typeof PHOTOS
  | typeof STYLE;

// EditListingWizardTab component supports these tabs
export const SUPPORTED_TABS: TabType[] = [
  DETAILS,
  PRICING,
  PRICING_AND_STOCK,
  DELIVERY,
  LOCATION,
  AVAILABILITY,
  PHOTOS,
  STYLE,
];

interface PathParams {
  type?: string;
  id?: string;
  tab?: TabType;
  [key: string]: string | undefined;
}

const pathParamsToNextTab = (params: PathParams, tab: TabType, marketplaceTabs: TabType[]): PathParams => {
  const nextTabIndex = marketplaceTabs.findIndex(s => s === tab) + 1;
  const nextTab: TabType =
    nextTabIndex < marketplaceTabs.length
      ? marketplaceTabs[nextTabIndex]
      : marketplaceTabs[marketplaceTabs.length - 1];
  return { ...params, tab: nextTab };
};

// When user has update draft listing, he should be redirected to next EditListingWizardTab
const redirectAfterDraftUpdate = (
  listingId: any,
  params: PathParams,
  tab: TabType,
  marketplaceTabs: TabType[],
  history: any,
  routes: any
) => {
  const listingUUID = listingId.uuid;
  const currentPathParams: PathParams = {
    ...params,
    type: LISTING_PAGE_PARAM_TYPE_DRAFT,
    id: listingUUID,
  };

  // Replace current "new" path to "draft" path.
  // Browser's back button should lead to editing current draft instead of creating a new one.
  if (params.type === LISTING_PAGE_PARAM_TYPE_NEW) {
    const draftURI = createResourceLocatorString('EditListingPage', routes, currentPathParams as any, {});
    history.replace(draftURI);
  }

  // Redirect to next tab
  const nextPathParams = pathParamsToNextTab(currentPathParams, tab, marketplaceTabs);
  const to = createResourceLocatorString('EditListingPage', routes, nextPathParams as any, {});
  history.push(to);
};

interface EditListingWizardTabProps {
  // Props required by Tabs component
  tabId?: string;
  tabLabel?: string;
  tabLinkProps?: any;
  selected?: boolean;
  disabled?: boolean;
  // Wizard tab props
  tab: TabType;
  marketplaceTabs: TabType[];
  params: PathParams;
  locationSearch: string;
  errors: any;
  fetchInProgress: boolean;
  newListingPublished: boolean;
  handleCreateFlowTabScrolling: (val: boolean) => void;
  handlePublishListing: (listingId: any) => void;
  history: any;
  images: any[];
  listing: any | null;
  weeklyExceptionQueries: any[];
  monthlyExceptionQueries: any[];
  allExceptions: any[];
  onFetchExceptions: () => void;
  onAddAvailabilityException: (exception: any) => void;
  onDeleteAvailabilityException: (exception: any) => void;
  onUpdateListing: (tab: TabType, values: any, config?: any) => Promise<any>;
  onCreateListingDraft: (values: any, config: any) => Promise<any>;
  onImageUpload: (file: File) => Promise<any>;
  onManageDisableScrolling: (elementId: string, disable: boolean) => void;
  onListingTypeChange: (listingType: string) => void;
  onRemoveImage: (imageId: string) => void;
  updatedTab: TabType | null;
  updateInProgress: boolean;
  tabSubmitButtonText: string;
  config: any;
  routeConfiguration: any;
  titleId: string;
  intl: any;
}

/**
 * A single tab on the EditListingWizard.
 *
 * @component
 * @param {Object} props
 * @returns {JSX.Element} EditListingWizardTab component
 */
const EditListingWizardTab: React.FC<EditListingWizardTabProps> = props => {
  // Don't destructure the Tabs props - they need to remain on props for the Tabs component
  const {
    tab,
    marketplaceTabs,
    params,
    locationSearch,
    errors,
    fetchInProgress,
    newListingPublished,
    handleCreateFlowTabScrolling,
    handlePublishListing,
    history,
    images,
    listing,
    weeklyExceptionQueries,
    monthlyExceptionQueries,
    allExceptions,
    onFetchExceptions,
    onAddAvailabilityException,
    onDeleteAvailabilityException,
    onUpdateListing,
    onCreateListingDraft,
    onImageUpload,
    onManageDisableScrolling,
    onListingTypeChange,
    onRemoveImage,
    updatedTab,
    updateInProgress,
    tabSubmitButtonText,
    config,
    routeConfiguration,
    titleId,
    intl,
    // Keep Tabs props out of destructuring so they remain on props
    // tabId, tabLabel, tabLinkProps, selected, disabled
  } = props;

  const { type } = params;
  const isNewURI = type === LISTING_PAGE_PARAM_TYPE_NEW;
  const isDraftURI = type === LISTING_PAGE_PARAM_TYPE_DRAFT;
  const isNewListingFlow = isNewURI || isDraftURI;

  const currentListing = ensureListing(listing);

  // New listing flow has automatic redirects to new tab on the wizard
  // and the last panel calls publishListing API endpoint.
  const automaticRedirectsForNewListingFlow = (currentTab: TabType, listingId: any) => {
    if (currentTab !== marketplaceTabs[marketplaceTabs.length - 1]) {
      // Create listing flow: smooth scrolling polyfill to scroll to correct tab
      handleCreateFlowTabScrolling(false);

      // After successful saving of draft data, user should be redirected to next tab
      redirectAfterDraftUpdate(
        listingId,
        params,
        currentTab,
        marketplaceTabs,
        history,
        routeConfiguration
      );
    } else {
      handlePublishListing(listingId);
    }
  };

  const onCompleteEditListingWizardTab = (currentTab: TabType, updateValues: any) => {
    const onUpdateListingOrCreateListingDraft = isNewURI
      ? (tab: TabType, values: any) => onCreateListingDraft(values, config)
      : (tab: TabType, values: any) => onUpdateListing(tab, values, config);

    const updateListingValues = isNewURI
      ? updateValues
      : { ...updateValues, id: currentListing.id };

    return onUpdateListingOrCreateListingDraft(currentTab, updateListingValues)
      .then(r => {
        // In Availability tab, the submitted data (plan) is inside a modal
        // We don't redirect provider immediately after plan is set
        if (isNewListingFlow && currentTab !== AVAILABILITY) {
          const listingId = r.data.data.id;
          automaticRedirectsForNewListingFlow(currentTab, listingId);
        }
      })
      .catch(e => {
        // No need for extra actions
      });
  };

  const panelProps = (currentTab: TabType) => {
    return {
      className: css.panel,
      errors,
      listing,
      panelUpdated: updatedTab === currentTab,
      params,
      locationSearch,
      updateInProgress,
      // newListingPublished and fetchInProgress are flags for the last wizard tab
      ready: newListingPublished,
      disabled: fetchInProgress,
      submitButtonText: tabSubmitButtonText,
      listingTypes: config.listing.listingTypes,
      onManageDisableScrolling,
      onSubmit: (values: any) => {
        return onCompleteEditListingWizardTab(currentTab, values);
      },
      intl,
      updatePageTitle: ({ panelHeading }: { panelHeading: string }) => (
        <Helmet>
          <title>{intl.formatMessage({ id: titleId }, { panelHeading })}</title>
        </Helmet>
      ),
    };
  };

  // TODO: add missing cases for supported tabs
  switch (tab) {
    case DETAILS: {
      return (
        <EditListingDetailsPanel
          {...panelProps(DETAILS)}
          onListingTypeChange={onListingTypeChange}
          config={config}
        />
      );
    }
    case PRICING_AND_STOCK: {
      return (
        <EditListingPricingAndStockPanel
          {...panelProps(PRICING_AND_STOCK)}
          marketplaceCurrency={config.currency}
          listingMinimumPriceSubUnits={config.listingMinimumPriceSubUnits}
        />
      );
    }
    case PRICING: {
      return (
        <EditListingPricingPanel
          {...panelProps(PRICING)}
          marketplaceCurrency={config.currency}
          listingMinimumPriceSubUnits={config.listingMinimumPriceSubUnits}
        />
      );
    }
    case DELIVERY: {
      return (
        <EditListingDeliveryPanel {...panelProps(DELIVERY)} marketplaceCurrency={config.currency} />
      );
    }
    case LOCATION: {
      return <EditListingLocationPanel {...panelProps(LOCATION)} />;
    }
    case AVAILABILITY: {
      return (
        <EditListingAvailabilityPanel
          allExceptions={allExceptions}
          weeklyExceptionQueries={weeklyExceptionQueries as any}
          monthlyExceptionQueries={monthlyExceptionQueries as any}
          onFetchExceptions={onFetchExceptions as any}
          onAddAvailabilityException={onAddAvailabilityException as any}
          onDeleteAvailabilityException={onDeleteAvailabilityException as any}
          onNextTab={() =>
            redirectAfterDraftUpdate(
              currentListing.id,
              params,
              tab,
              marketplaceTabs,
              history,
              routeConfiguration
            )
          }
          config={config}
          history={history}
          routeConfiguration={routeConfiguration}
          {...panelProps(AVAILABILITY)}
        />
      );
    }
    case PHOTOS: {
      return (
        <EditListingPhotosPanel
          {...panelProps(PHOTOS)}
          listingImageConfig={config.layout.listingImage}
          images={images}
          onImageUpload={onImageUpload}
          onRemoveImage={onRemoveImage}
        />
      );
    }
    case STYLE: {
      return (
        <EditListingStylePanel
          {...panelProps(STYLE)}
        />
      );
    }
    default:
      return null;
  }
};

export default EditListingWizardTab;
