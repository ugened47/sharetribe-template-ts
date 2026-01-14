import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';
import type { History } from 'history';

// Import contexts and util modules
import { FormattedMessage, intlShape, useIntl, IntlShape } from '../../util/reactIntl';
import { displayPrice, MergedConfig, ListingType } from '../../util/configHelpers';
import { Money as SdkMoney } from '../../util/sdkLoader';
import { pathByRouteName } from '../../util/routes';
import { propTypes as customPropTypes } from '../../util/types';
import { formatMoney } from '../../util/currency';
import { createSlug } from '../../util/urlHelpers';
import { isTransactionInitiateListingNotFoundError } from '../../util/errors';
import * as validators from '../../util/validators';
import { getProcess } from '../../transactions/transaction';
import type { Listing, Transaction, UUID } from '@vansite/ts-sharetribe-flex-sdk';
import type { FormRenderProps } from 'react-final-form';

// Import shared components
import {
  FieldTextInput,
  Form,
  ErrorMessage,
  H3,
  H4,
  Heading,
  NamedLink,
  Page,
  PrimaryButton,
  TopbarSimplified,
} from '../../components';

import { getTransactionTypeData } from './CheckoutPageTransactionHelpers';
import type { Route } from '../../routing/routeConfiguration';

import DetailsSideCard from './DetailsSideCard';
import MobileListingImage from './MobileListingImage';

import css from './CheckoutPage.module.css';

interface CheckoutPageWithInquiryProcessProps {
  scrollingDisabled: boolean;
  intl: IntlShape;
  config: MergedConfig;
  processName: string;
  pageData: {
    listing?: Listing;
    transaction?: Transaction;
    orderData?: Record<string, unknown>;
  };
  listingTitle: string;
  title: string;
  showListingImage?: boolean;
  initiateInquiryError?: Error;
  history: History<unknown>;
  routeConfiguration: Route[];
  onInquiryWithoutPayment: (params: Record<string, unknown>, processAlias: string, transitionName: string) => void | Promise<unknown>;
  onSubmitCallback?: () => void;
}

interface FormValues {
  inquiryMessage: string;
}

interface CustomFormRenderProps extends FormRenderProps<FormValues, Partial<FormValues>> {
  rootClassName?: string;
  className?: string;
  submitButtonWrapperClassName?: string;
  authorDisplayName?: string;
  formId?: string;
  inProgress?: boolean;
}

const handleSubmit = (
  submitting: boolean,
  setSubmitting: React.Dispatch<React.SetStateAction<boolean>>,
  props: CheckoutPageWithInquiryProcessProps
) => (values: FormValues) => {
  if (submitting) {
    return;
  }
  setSubmitting(true);

  const {
    history,
    config,
    routeConfiguration,
    pageData,
    processName,
    onInquiryWithoutPayment,
    onSubmitCallback,
  } = props;

  const { inquiryMessage } = values;

  const { listingType, transactionProcessAlias, unitType } =
    pageData?.listing?.attributes?.publicData || {};

  const process = processName ? getProcess(processName) : null;
  const transitions = process?.transitions || {};
  const transition = transitions.INQUIRE_WITHOUT_PAYMENT;

  // These are the inquiry parameters for the (one and only) transition
  const inquiryParams = {
    listingId: pageData?.listing?.id,
    protectedData: {
      inquiryMessage,
      ...getTransactionTypeData(listingType, unitType, config),
    },
  };

  // This makes a single transition directly to the API endpoint
  // (unlike in the payment-related processes, where call is proxied through the server to make privileged transition)
  const inquiryResult = onInquiryWithoutPayment && onInquiryWithoutPayment(inquiryParams, transactionProcessAlias, transition);
  if (inquiryResult && typeof inquiryResult.then === 'function') {
    inquiryResult
      .then((transactionId: unknown) => {
        setSubmitting(false);
        if (onSubmitCallback) {
          onSubmitCallback();
        }

        // Safely extract UUID from transaction ID
        const id = transactionId && typeof transactionId === 'object' && 'uuid' in transactionId && typeof transactionId.uuid === 'string'
          ? transactionId.uuid
          : '';

        const orderDetailsPath = pathByRouteName('OrderDetailsPage', routeConfiguration, {
          id,
        });
        history.push(orderDetailsPath);
      })
      .catch((err: unknown) => {
        console.error(err);
        setSubmitting(false);
      });
  } else {
    // If it's not a promise, assume it succeeded
    setSubmitting(false);
    if (onSubmitCallback) {
      onSubmitCallback();
    }
  }
};

/**
 * Checkout page for inquiry process.
 */
export const CheckoutPageWithInquiryProcess: React.FC<CheckoutPageWithInquiryProcessProps> = props => {
  const [submitting, setSubmitting] = useState(false);
  const intl = useIntl();

  const {
    scrollingDisabled,
    intl: intlProp,
    config,
    processName,
    pageData,
    listingTitle,
    title,
    showListingImage = true,
    initiateInquiryError,
    history,
    routeConfiguration,
    onInquiryWithoutPayment,
    onSubmitCallback,
  } = props;

  const onSubmit = handleSubmit(submitting, setSubmitting, props);

  const { listing } = pageData;
  const { price, publicData } = listing?.attributes || {};

  // Convert price from sharetribe.Money to sdkTypes.Money
  // The Listing attributes use sharetribe.Money which is incompatible with sdkTypes.Money
  // We need to extract the amount and currency and create a new sdkTypes.Money instance
  const getSdkMoney = (money: { amount: string | number; currency: string } | null): InstanceType<typeof SdkMoney> | null => {
    if (!money) return null;
    const amount = typeof money.amount === 'string' ? parseInt(money.amount, 10) : money.amount;
    return new SdkMoney(amount, money.currency);
  };

  const sdkPrice = price ? getSdkMoney(price) : null;

  // The API adds images and author to the Listing response
  // We safely check for these properties using optional chaining
  const firstImage = listing && 'images' in listing && Array.isArray(listing.images) && listing.images.length > 0
    ? listing.images[0]
    : null;
  const listingTitleLink = (
    <NamedLink
      name="ListingPage"
      params={{ id: listing?.id?.uuid || '', slug: createSlug(listingTitle) || '' }}
    >
      {listingTitle}
    </NamedLink>
  );

  const listingType = publicData?.listingType;
  const listingTypeConfigs = config.listing?.listingTypes || [];
  const listingTypeConfig = listingTypeConfigs.find((conf: ListingType) => conf.listingType === listingType);
  const showPrice = displayPrice(listingTypeConfig);

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <TopbarSimplified />
      <div className={css.contentContainer}>
        <MobileListingImage
          listingTitle={listingTitle}
          author={listing && 'author' in listing ? listing.author : undefined}
          firstImage={firstImage}
          layoutListingImageConfig={config.layout?.listingImage}
          showListingImage={showListingImage}
        />
        <main className={css.orderFormContainer}>
          <div className={css.headingContainer}>
            <H3 as="h1" className={css.heading}>
              {title}
            </H3>
            <H4 as="h2" className={css.detailsHeadingMobile}>
              <FormattedMessage
                id="CheckoutPage.listingTitle"
                values={{ listingTitle: listingTitleLink }}
              />

              {showPrice && sdkPrice ? (
                <>
                  <br />
                  <span className={css.inquiryPrice}>{formatMoney(intl, sdkPrice)}</span>
                </>
              ) : null}
            </H4>
          </div>

          <section className={css.paymentContainer}>
            <FinalForm
              onSubmit={onSubmit}
              render={(formRenderProps: CustomFormRenderProps) => {
                const {
                  rootClassName,
                  className,
                  submitButtonWrapperClassName,
                  formId,
                  handleSubmit: handleSubmitForm,
                  inProgress,
                  authorDisplayName,
                } = formRenderProps;

                const classes = classNames(rootClassName || css.root, className);
                const submitInProgress = inProgress;
                const submitDisabled = submitInProgress;

                return (
                  <Form
                    className={classes}
                    onSubmit={handleSubmitForm}
                    enforcePagePreloadFor="OrderDetailsPage"
                  >
                    <div className={css.section}>
                      <Heading as="h4" rootClassName={css.sectionHeading}>
                        <FormattedMessage
                          id="CheckoutPageWithInquiryProcess.messageLabel"
                          values={{ authorDisplayName }}
                        />
                      </Heading>

                      <FieldTextInput
                        className={css.fieldInquiryMessage}
                        type="textarea"
                        name="inquiryMessage"
                        id={formId ? `${formId}.message` : 'message'}
                        placeholder={intl.formatMessage(
                          {
                            id: 'CheckoutPageWithInquiryProcess.messagePlaceholder',
                          },
                          { authorDisplayName }
                        )}
                        validate={validators.requiredAndNonEmptyString(
                          intl.formatMessage({
                            id: 'CheckoutPageWithInquiryProcess.messageRequired',
                          })
                        )}
                      />
                    </div>

                    <div className={submitButtonWrapperClassName}>
                      <ErrorMessage error={initiateInquiryError} />
                      <PrimaryButton
                        type="submit"
                        inProgress={submitInProgress}
                        disabled={submitDisabled}
                      >
                        <FormattedMessage id="CheckoutPageWithInquiryProcess.submitButtonText" />
                      </PrimaryButton>
                    </div>
                  </Form>
                );
              }}
            />
          </section>
        </main>

        <DetailsSideCard
          listing={listing}
          listingTitle={listingTitle}
          author={(listing as any)?.author}
          firstImage={firstImage}
          layoutListingImageConfig={config.layout.listingImage}
          processName={processName}
          showPrice={showPrice && !!price}
          showListingImage={showListingImage}
          intl={intl}
          speculateTransactionErrorMessage={null}
        />
      </div>
    </Page>
  );
};

export default CheckoutPageWithInquiryProcess;