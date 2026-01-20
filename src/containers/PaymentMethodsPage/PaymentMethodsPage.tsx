import React, { useState } from 'react';
import { compose } from 'redux';
import { connect } from 'react-redux';

import { useConfiguration } from '../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { ensureCurrentUser, ensureStripeCustomer, ensurePaymentMethodCard, type CurrentUser } from '../../util/data';
import { propTypes } from '../../util/types';
import { showCreateListingLinkForUser, showPaymentDetailsForUser } from '../../util/userHelpers';
import { savePaymentMethod, deletePaymentMethod } from '../../ducks/paymentMethods.duck';
import { handleCardSetup } from '../../ducks/stripe.duck';
import { manageDisableScrolling, isScrollingDisabled } from '../../ducks/ui.duck';

import { H3, SavedCardDetails, Page, UserNav, LayoutSideNavigation } from '../../components';

import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';

import PaymentMethodsForm from './PaymentMethodsForm/PaymentMethodsForm';

import { createStripeSetupIntent, stripeCustomer } from './PaymentMethodsPage.duck';

import css from './PaymentMethodsPage.module.css';

/**
 * The payment methods page.
 *
 * @component
 */
export interface PaymentMethodsPageProps {
  currentUser?: CurrentUser | null;
  scrollingDisabled: boolean;
  addPaymentMethodError?: any;
  deletePaymentMethodError?: any;
  createStripeCustomerError?: any;
  handleCardSetupError?: any;
  onCreateSetupIntent: () => Promise<any>;
  onHandleCardSetup: (params: any) => Promise<any>;
  onSavePaymentMethod: (stripeCustomer: any, newPaymentMethod: any) => Promise<any>;
  onDeletePaymentMethod: () => Promise<any>;
  fetchStripeCustomer: () => Promise<any>;
  onManageDisableScrolling: (componentId: string, disableScrolling: boolean) => void;
  stripeCustomerFetched: boolean;
  deletePaymentMethodInProgress: boolean;
}

const PaymentMethodsPageComponent: React.FC<PaymentMethodsPageProps> = props => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cardState, setCardState] = useState<string | null>(null);
  const intl = useIntl();
  const config = useConfiguration();

  const {
    currentUser,
    addPaymentMethodError,
    deletePaymentMethodError,
    createStripeCustomerError,
    handleCardSetupError,
    deletePaymentMethodInProgress,
    onCreateSetupIntent,
    onHandleCardSetup,
    onSavePaymentMethod,
    onDeletePaymentMethod,
    fetchStripeCustomer,
    scrollingDisabled,
    onManageDisableScrolling,
    stripeCustomerFetched,
  } = props;

  const getClientSecret = (setupIntent: any) => {
    return setupIntent && setupIntent.attributes ? setupIntent.attributes.clientSecret : null;
  };

  const getPaymentParams = (currentUser: CurrentUser | null | undefined, formValues: any) => {
    const { name, addressLine1, addressLine2, postal, state, city, country } = formValues;
    const addressMaybe =
      addressLine1 && postal
        ? {
            address: {
              city: city,
              country: country,
              line1: addressLine1,
              line2: addressLine2,
              postal_code: postal,
              state: state,
            },
          }
        : {};
    const billingDetails = {
      name,
      email: ensureCurrentUser(currentUser).attributes?.email || '',
      ...addressMaybe,
    };

    const paymentParams = {
      payment_method_data: {
        billing_details: billingDetails,
      },
    };

    return paymentParams;
  };

  const handleSubmit = (params: any) => {
    setIsSubmitting(true);
    const ensuredCurrentUser = ensureCurrentUser(currentUser as any);
    const stripeCustomer = ensuredCurrentUser.stripeCustomer;
    const { stripe, card, formValues } = params;

    onCreateSetupIntent()
      .then(setupIntent => {
        const stripeParams = {
          stripe,
          card,
          setupIntentClientSecret: getClientSecret(setupIntent),
          paymentParams: getPaymentParams(currentUser, formValues),
        };

        return onHandleCardSetup(stripeParams);
      })
      .then(result => {
        const newPaymentMethod = result.setupIntent.payment_method;
        // Note: stripe.handleCardSetup might return an error inside successful call (200), but those are rejected in thunk functions.

        return onSavePaymentMethod(stripeCustomer, newPaymentMethod);
      })
      .then(() => {
        // Update currentUser entity and its sub entities: stripeCustomer and defaultPaymentMethod
        fetchStripeCustomer();
        setIsSubmitting(false);
        setCardState('default');
      })
      .catch(error => {
        console.error(error);
        setIsSubmitting(false);
      });
  };

  const handleRemovePaymentMethod = () => {
    onDeletePaymentMethod().then(() => {
      fetchStripeCustomer();
    });
  };

  const title = intl.formatMessage({ id: 'PaymentMethodsPage.title' });

  const ensuredCurrentUser = ensureCurrentUser(currentUser as any);
  const currentUserLoaded = !!ensuredCurrentUser.id;

  const hasDefaultPaymentMethod =
    currentUser &&
    (ensureStripeCustomer(currentUser.stripeCustomer as any).attributes as Record<string, unknown>).stripeCustomerId &&
    ensurePaymentMethodCard((currentUser as any).stripeCustomer?.defaultPaymentMethod).id;

  // Get first and last name of the current user and use it in the StripePaymentForm to autofill the name field
  const userName = currentUserLoaded
    ? `${(ensuredCurrentUser.attributes?.profile as any)?.firstName || ''} ${(ensuredCurrentUser.attributes?.profile as any)?.lastName || ''}`.trim()
    : null;

  const initialValuesForStripePayment = { name: userName };

  const card = hasDefaultPaymentMethod
    ? (ensurePaymentMethodCard((currentUser as any).stripeCustomer?.defaultPaymentMethod).attributes as any).card
    : null;

  const showForm = cardState === 'replaceCard' || !hasDefaultPaymentMethod;
  const showCardDetails = !!hasDefaultPaymentMethod;

  const showManageListingsLink = showCreateListingLinkForUser(config, currentUser as any);
  const { showPayoutDetails, showPaymentMethods } = showPaymentDetailsForUser(config, currentUser as any);
  const accountSettingsNavProps = {
    currentPage: 'PaymentMethodsPage',
    showPaymentMethods,
    showPayoutDetails,
  };

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <LayoutSideNavigation
        topbar={
          <>
            <TopbarContainer
              desktopClassName={css.desktopTopbar}
              mobileClassName={css.mobileTopbar}
            />
            <UserNav
              currentPage="PaymentMethodsPage"
              showManageListingsLink={showManageListingsLink}
            />
          </>
        }
        sideNav={null}
        useAccountSettingsNav
        accountSettingsNavProps={accountSettingsNavProps}
        footer={<FooterContainer />}
        intl={intl}
      >
        <div className={css.content}>
          <H3 as="h1">
            <FormattedMessage id="PaymentMethodsPage.heading" />
          </H3>
          {!stripeCustomerFetched ? null : (
            <>
              {showCardDetails ? (
                <SavedCardDetails
                  card={card}
                  onManageDisableScrolling={onManageDisableScrolling}
                  onChange={setCardState}
                  onDeleteCard={handleRemovePaymentMethod}
                  deletePaymentMethodInProgress={deletePaymentMethodInProgress}
                />
              ) : null}
              {showForm ? (
                <PaymentMethodsForm
                  className={css.paymentForm}
                  formId="PaymentMethodsForm"
                  initialValues={initialValuesForStripePayment}
                  onSubmit={handleSubmit}
                  handleRemovePaymentMethod={handleRemovePaymentMethod}
                  hasDefaultPaymentMethod={!!hasDefaultPaymentMethod}
                  addPaymentMethodError={addPaymentMethodError}
                  deletePaymentMethodError={deletePaymentMethodError}
                  createStripeCustomerError={createStripeCustomerError}
                  handleCardSetupError={handleCardSetupError}
                  inProgress={isSubmitting}
                />
              ) : null}
            </>
          )}
        </div>
      </LayoutSideNavigation>
    </Page>
  );
};

const mapStateToProps = (state: any) => {
  const { currentUser } = state.user;

  const {
    deletePaymentMethodInProgress,
    addPaymentMethodError,
    deletePaymentMethodError,
    createStripeCustomerError,
  } = state.paymentMethods;

  const { stripeCustomerFetched } = state.PaymentMethodsPage;

  const { handleCardSetupError } = state.stripe;
  return {
    currentUser,
    scrollingDisabled: isScrollingDisabled(state),
    deletePaymentMethodInProgress,
    addPaymentMethodError,
    deletePaymentMethodError,
    createStripeCustomerError,
    handleCardSetupError,
    stripeCustomerFetched,
  };
};

const mapDispatchToProps = (dispatch: any) => ({
  onManageDisableScrolling: (componentId: string, disableScrolling: boolean) =>
    dispatch(manageDisableScrolling(componentId, disableScrolling)),
  fetchStripeCustomer: () => dispatch(stripeCustomer()),
  onHandleCardSetup: (params: any) => dispatch(handleCardSetup(params)),
  onCreateSetupIntent: () => dispatch(createStripeSetupIntent()),
  onSavePaymentMethod: (stripeCustomer: any, newPaymentMethod: any) =>
    dispatch(savePaymentMethod(stripeCustomer, newPaymentMethod)),
  onDeletePaymentMethod: () => dispatch(deletePaymentMethod()),
});

const PaymentMethodsPage = compose(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(PaymentMethodsPageComponent);

export default PaymentMethodsPage;
