import React, { useEffect, useState, FC, ReactNode } from 'react';
import classNames from 'classnames';

import { useIntl } from '../../../util/reactIntl';
import { userDisplayNameAsString } from '../../../util/data';
import { isMobileSafari } from '../../../util/userAgent';
import { createSlug } from '../../../util/urlHelpers';
import { displayPrice } from '../../../util/configHelpers';
import type { UUID } from '@vansite/ts-sharetribe-flex-sdk';

import { AvatarLarge, NamedLink, UserDisplayName } from '../../../components';

import type { StateData } from '../TransactionPage.stateData';
import SendMessageForm from '../SendMessageForm/SendMessageForm';
import TextMaybe from '../TextMaybe/TextMaybe';

// These are internal components that make this file more readable.
import BreakdownMaybe from './BreakdownMaybe';
import DetailCardHeadingsMaybe from './DetailCardHeadingsMaybe';
import DetailCardImage from './DetailCardImage';
import DeliveryInfoMaybe from './DeliveryInfoMaybe';
import BookingLocationMaybe from './BookingLocationMaybe';
import FeedSection from './FeedSection';
import DiminishedActionButtonMaybe from './DiminishedActionButtonMaybe';
import PanelHeading from './PanelHeading';

import css from './TransactionPanel.module.css';

interface TransactionPartyInfo {
  isCustomer: boolean;
  isCustomerBanned: boolean;
  isCustomerDeleted: boolean;
  isProvider: boolean;
  isProviderBanned: boolean;
  isProviderDeleted: boolean;
}

interface DisplayNamesResult {
  authorDisplayName: ReactNode;
  customerDisplayName: ReactNode;
  otherUserDisplayNameString: string;
}

// Helper function to get display names for different roles
const displayNames = (
  currentUser: any,
  provider: any,
  customer: any,
  intl: any
): DisplayNamesResult => {
  const authorDisplayName = <UserDisplayName user={provider} intl={intl} />;
  const customerDisplayName = <UserDisplayName user={customer} intl={intl} />;

  let otherUserDisplayNameString = '';
  const currentUserIsCustomer =
    currentUser.id && customer?.id && currentUser.id.uuid === customer?.id?.uuid;
  const currentUserIsProvider =
    currentUser.id && provider?.id && currentUser.id.uuid === provider?.id?.uuid;

  if (currentUserIsCustomer) {
    otherUserDisplayNameString = userDisplayNameAsString(provider, '');
  } else if (currentUserIsProvider) {
    otherUserDisplayNameString = userDisplayNameAsString(customer, '');
  }

  return {
    authorDisplayName,
    customerDisplayName,
    otherUserDisplayNameString,
  };
};

const allowShowingExtraInfo = (
  showExtraInfo: boolean | undefined,
  transactionPartyInfo: TransactionPartyInfo
): boolean => {
  const {
    isCustomer,
    isCustomerBanned,
    isCustomerDeleted,
    isProvider,
    isProviderBanned,
    isProviderDeleted,
  } = transactionPartyInfo;
  return (
    !!showExtraInfo &&
    ((isProvider && !isCustomerBanned && !isCustomerDeleted) ||
      (isCustomer && !isProviderBanned && !isProviderDeleted))
  );
};

interface MessageFormValues {
  message: string;
}

interface TransactionPanelProps {
  rootClassName?: string;
  className?: string;
  currentUser: any;
  transactionRole: 'customer' | 'provider';
  listing: any;
  customer: any;
  provider: any;
  transitions: any[];
  protectedData?: any;
  messages: any[];
  initialMessageFailed?: boolean;
  savePaymentMethodFailed?: boolean;
  fetchMessagesError?: any;
  sendMessageInProgress?: boolean;
  sendMessageError?: any;
  onOpenDisputeModal?: () => void;
  onSendMessage?: (transactionId: UUID, message: string, config: any) => Promise<any>;
  stateData?: StateData;
  showBookingLocation?: boolean;
  requestQuote?: ReactNode;
  offer?: ReactNode;
  activityFeed?: ReactNode;
  actionButtons?: (containerId: string) => ReactNode;
  isInquiryProcess?: boolean;
  orderBreakdown?: ReactNode;
  orderPanel?: ReactNode;
  config: any;
  hasViewingRights?: boolean;
  showListingImage?: boolean;
}

/**
 * Transaction panel
 *
 * @component
 */
const TransactionPanelComponent: FC<TransactionPanelProps> = (props) => {
  const intl = useIntl();
  const [sendMessageFormFocused, setSendMessageFormFocused] = useState(false);
  const [isMobSaf, setIsMobSaf] = useState(false);

  useEffect(() => {
    setIsMobSaf(isMobileSafari());
  }, []);

  const onSendMessageFormFocus = () => {
    setSendMessageFormFocused(true);
    if (isMobSaf) {
      // Scroll to bottom
      window.scroll({ top: document.body.scrollHeight, left: 0, behavior: 'smooth' });
    }
  };

  const onSendMessageFormBlur = () => {
    setSendMessageFormFocused(false);
  };

  const onMessageSubmit = (values: Record<string, unknown>, form: any) => {
    const message = values.message ? (values.message as string).trim() : null;
    const { transactionId, onSendMessage, config } = props as any;

    if (!message || !onSendMessage) {
      return;
    }
    onSendMessage(transactionId, message, config)
      .then((messageId: any) => {
        form.reset();
        scrollToMessage(messageId);
      })
      .catch((e: any) => {
        // Ignore, Redux handles the error
      });
  };

  const scrollToMessage = (messageId: UUID) => {
    const selector = `#msg-${messageId.uuid}`;
    const el = document.querySelector(selector);
    if (el) {
      el.scrollIntoView({
        block: 'start',
        behavior: 'smooth',
      });
    }
  };

  const {
    rootClassName,
    className,
    currentUser,
    transactionRole,
    listing,
    customer,
    provider,
    transitions = [],
    protectedData,
    messages = [],
    initialMessageFailed = false,
    savePaymentMethodFailed = false,
    fetchMessagesError,
    sendMessageInProgress = false,
    sendMessageError,
    onOpenDisputeModal,
    showListingImage = true,
    stateData = {} as StateData,
    showBookingLocation = false,
    requestQuote,
    offer,
    activityFeed,
    actionButtons,
    isInquiryProcess = false,
    orderBreakdown,
    orderPanel,
    config,
    hasViewingRights = false,
  } = props;

  const hasTransitions = transitions.length > 0;
  const isCustomer = transactionRole === 'customer';
  const isProvider = transactionRole === 'provider';

  const listingDeleted = !!listing?.attributes?.deleted;
  const isCustomerBanned = !!customer?.attributes?.banned;
  const isCustomerDeleted = !!customer?.attributes?.deleted;
  const isProviderBanned = !!provider?.attributes?.banned;
  const isProviderDeleted = !!provider?.attributes?.deleted;

  const transactionPartyInfo: TransactionPartyInfo = {
    isCustomer,
    isCustomerBanned,
    isCustomerDeleted,
    isProvider,
    isProviderBanned,
    isProviderDeleted,
  };

  const { authorDisplayName, customerDisplayName, otherUserDisplayNameString } = displayNames(
    currentUser,
    provider,
    customer,
    intl
  );

  const deletedListingTitle = intl.formatMessage({
    id: 'TransactionPanel.deletedListingTitle',
  });

  const listingTitle = listingDeleted ? deletedListingTitle : listing?.attributes?.title;
  const firstImage = listing?.images?.length > 0 ? listing?.images[0] : null;

  const listingType = listing?.attributes?.publicData?.listingType;
  const listingTypeConfigs = config.listing.listingTypes;
  const listingTypeConfig = listingTypeConfigs.find((conf: any) => conf.listingType === listingType);
  const showPrice = isInquiryProcess && displayPrice(listingTypeConfig);
  const showBreakDown = stateData.showBreakDown !== false; // NOTE: undefined defaults to true due to historical reasons.

  const showSendMessageForm =
    !isCustomerBanned && !isCustomerDeleted && !isProviderBanned && !isProviderDeleted;

  // Only show order panel for users who have listing viewing rights, otherwise
  // show the detail card heading.
  const showOrderPanel = stateData.showOrderPanel && hasViewingRights;
  const showDetailCardHeadings = stateData.showDetailCardHeadings || !hasViewingRights;

  const deliveryMethod = protectedData?.deliveryMethod || 'none';
  const priceVariantName = protectedData?.priceVariantName;

  const inquiryMessage = !isCustomerBanned
    ? protectedData?.inquiryMessage
    : intl.formatMessage({ id: 'TransactionPage.messageSenderBanned' });

  const classes = classNames(rootClassName || css.root, className);

  return (
    <div className={classes}>
      <div className={css.container}>
        <div className={css.txInfo}>
          <DetailCardImage
            rootClassName={css.imageWrapperMobile}
            avatarWrapperClassName={css.avatarWrapperMobile}
            listingTitle={listingTitle}
            image={firstImage as any}
            provider={provider}
            isCustomer={isCustomer}
            showListingImage={showListingImage}
            listingImageConfig={config.layout.listingImage}
          />
          {isProvider ? (
            <div className={css.avatarWrapperProviderDesktop}>
              <AvatarLarge user={customer} className={css.avatarDesktop} />
            </div>
          ) : null}

          <PanelHeading
            processName={stateData.processName}
            processState={stateData.processState}
            showExtraInfo={allowShowingExtraInfo(stateData.showExtraInfo, transactionPartyInfo)}
            showPriceOnMobile={showPrice}
            price={listing?.attributes?.price}
            intl={intl}
            deliveryMethod={deliveryMethod}
            isPendingPayment={!!stateData.isPendingPayment}
            transactionRole={transactionRole}
            providerName={authorDisplayName as string}
            customerName={customerDisplayName as string}
            listingId={listing?.id?.uuid}
            listingTitle={listingTitle}
            listingDeleted={listingDeleted}
          />

          <TextMaybe
            rootClassName={css.inquiryMessageContainer}
            heading={intl.formatMessage({ id: 'TransactionPanel.inquiryMessageHeading' })}
            text={inquiryMessage}
            isOwn={isCustomer}
            showText={isInquiryProcess}
          />

          {requestQuote}
          {offer}

          {!isInquiryProcess ? (
            <div className={css.orderDetails}>
              <div className={css.orderDetailsMobileSection}>
                {showBreakDown ? (
                  <BreakdownMaybe
                    orderBreakdown={orderBreakdown}
                    processName={stateData.processName}
                    priceVariantName={priceVariantName}
                  />
                ) : null}
                <DiminishedActionButtonMaybe
                  id="mobile_disputeOrderButton"
                  showDispute={stateData.showDispute}
                  onOpenDisputeModal={onOpenDisputeModal}
                />
              </div>

              {savePaymentMethodFailed ? (
                <p className={css.genericError}>
                  {intl.formatMessage(
                    { id: 'TransactionPanel.savePaymentMethodFailed' },
                    {
                      paymentMethodsPageLink: (
                        <NamedLink name="PaymentMethodsPage">
                          {intl.formatMessage({ id: 'TransactionPanel.paymentMethodsPageLink' })}
                        </NamedLink>
                      ),
                    }
                  )}
                </p>
              ) : null}
              <DeliveryInfoMaybe
                className={css.deliveryInfoSection}
                protectedData={protectedData}
                listing={listing}
                locale={config.localization.locale}
              />
              <BookingLocationMaybe
                className={css.deliveryInfoSection}
                listing={listing}
                showBookingLocation={showBookingLocation}
              />
            </div>
          ) : null}

          <FeedSection
            rootClassName={css.feedContainer}
            hasMessages={messages.length > 0}
            hasTransitions={hasTransitions}
            fetchMessagesError={fetchMessagesError}
            initialMessageFailed={initialMessageFailed}
            activityFeed={activityFeed}
            isConversation={isInquiryProcess}
          />
          {showSendMessageForm ? (
            <SendMessageForm
              formId="TransactionPanel.SendMessageForm"
              rootClassName={css.sendMessageForm}
              messagePlaceholder={intl.formatMessage(
                { id: 'TransactionPanel.sendMessagePlaceholder' },
                { name: otherUserDisplayNameString }
              )}
              inProgress={sendMessageInProgress}
              sendMessageError={sendMessageError}
              onFocus={onSendMessageFormFocus}
              onBlur={onSendMessageFormBlur}
              onSubmit={onMessageSubmit}
            />
          ) : (
            <div className={css.sendingMessageNotAllowed}>
              {intl.formatMessage({ id: 'TransactionPanel.sendingMessageNotAllowed' })}
            </div>
          )}

          {stateData.showActionButtons ? (
            <>
              <div className={css.mobileActionButtonSpacer}></div>
              <div className={css.mobileActionButtons}>{actionButtons?.('mobile')}</div>
            </>
          ) : null}
        </div>

        <div className={css.asideDesktop}>
          <div
            className={classNames(css.stickySection, { [css.noListingImage]: !showListingImage })}
          >
            <div className={css.detailCard}>
              <DetailCardImage
                avatarWrapperClassName={css.avatarWrapperDesktop}
                listingTitle={listingTitle}
                image={firstImage as any}
                provider={provider}
                isCustomer={isCustomer}
                showListingImage={showListingImage}
                listingImageConfig={config.layout.listingImage}
              />

              <DetailCardHeadingsMaybe
                showDetailCardHeadings={showDetailCardHeadings}
                showListingImage={showListingImage}
                listingTitle={
                  listingDeleted ? (
                    listingTitle
                  ) : (
                    <NamedLink
                      name="ListingPage"
                      params={{ id: listing.id?.uuid || '', slug: createSlug(listingTitle) || '' }}
                    >
                      {listingTitle}
                    </NamedLink>
                  )
                }
                showPrice={showPrice}
                price={listing?.attributes?.price}
                intl={intl}
              />
              {showOrderPanel ? orderPanel : null}
              {showBreakDown ? (
                <BreakdownMaybe
                  className={css.breakdownContainer}
                  orderBreakdown={orderBreakdown}
                  processName={stateData.processName}
                  priceVariantName={priceVariantName}
                />
              ) : null}

              {stateData.showActionButtons ? (
                <div className={css.desktopActionButtons}>{actionButtons?.('desktop')}</div>
              ) : null}
            </div>
            <DiminishedActionButtonMaybe
              id="desktop_disputeOrderButton"
              showDispute={stateData.showDispute}
              onOpenDisputeModal={onOpenDisputeModal}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TransactionPanelComponent;
