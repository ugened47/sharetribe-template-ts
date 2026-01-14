import React from 'react';
import { compose } from 'redux';
import { connect } from 'react-redux';

import { useConfiguration } from '../../context/configurationContext';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { propTypes } from '../../util/types';
import { ensureCurrentUser } from '../../util/data';
import { showCreateListingLinkForUser, showPaymentDetailsForUser } from '../../util/userHelpers';

import { sendVerificationEmail } from '../../ducks/user.duck';
import { isScrollingDisabled } from '../../ducks/ui.duck';

import { H3, Page, UserNav, LayoutSideNavigation } from '../../components';

import TopbarContainer from '../../containers/TopbarContainer/TopbarContainer';
import FooterContainer from '../../containers/FooterContainer/FooterContainer';
import ContactDetailsForm from './ContactDetailsForm/ContactDetailsForm';
import css from './ContactDetailsPage.module.css';

import {
  saveContactDetails,
  saveContactDetailsClear,
  resetPassword,
} from './ContactDetailsPage.duck';

const TopbarContainerComponent = TopbarContainer as any;

interface ContactDetailsPageComponentProps {
  saveEmailError?: any;
  savePhoneNumberError?: any;
  saveContactDetailsInProgress?: boolean;
  currentUser?: any;
  contactDetailsChanged?: boolean;
  onChange?: () => void;
  scrollingDisabled?: boolean;
  sendVerificationEmailInProgress?: boolean;
  sendVerificationEmailError?: any;
  onResendVerificationEmail?: () => void;
  onSubmitContactDetails?: (values: any) => Promise<any>;
  onResetPassword?: (values: any) => Promise<any>;
  resetPasswordInProgress?: boolean;
  resetPasswordError?: any;
}

/**
 * @param {ContactDetailsPageComponentProps} props
 * @returns {JSX.Element} Contact details page component
 */
export const ContactDetailsPageComponent = (props: ContactDetailsPageComponentProps) => {
  const config = useConfiguration();
  const intl = useIntl();
  const {
    saveEmailError,
    savePhoneNumberError,
    saveContactDetailsInProgress,
    currentUser,
    contactDetailsChanged,
    onChange,
    scrollingDisabled,
    sendVerificationEmailInProgress = false,
    sendVerificationEmailError,
    onResendVerificationEmail,
    onSubmitContactDetails,
    onResetPassword,
    resetPasswordInProgress = false,
    resetPasswordError,
  } = props;
  const { userTypes = [] } = (config as any).user;

  const user = ensureCurrentUser(currentUser as any);
  const currentEmail = (user.attributes as any).email || '';
  const publicData = (user.attributes as any).profile.publicData || {};
  const userType = publicData?.userType;
  const protectedData = (user.attributes as any).profile.protectedData || {};
  const currentPhoneNumber = protectedData.phoneNumber || '';
  const userTypeConfig = userType && userTypes.find((config: any) => config.userType === userType);
  const isPhoneNumberIncluded = userTypeConfig?.defaultUserFields?.phoneNumber !== false;
  // ContactDetailsForm decides if it's allowed to show the input field.
  const phoneNumberMaybe =
    isPhoneNumberIncluded && currentPhoneNumber ? { phoneNumber: currentPhoneNumber } : {};

  const handleSubmit = (values: any) => {
    const phoneNumber = values.phoneNumber ? values.phoneNumber : null;
    return onSubmitContactDetails?.({ ...values, phoneNumber, currentEmail, currentPhoneNumber });
  };

  const contactInfoForm = user.id ? (
    <ContactDetailsForm
      className={css.form}
      initialValues={{ email: currentEmail, ...phoneNumberMaybe }}
      saveEmailError={saveEmailError}
      savePhoneNumberError={savePhoneNumberError}
      currentUser={currentUser}
      onResendVerificationEmail={onResendVerificationEmail}
      onResetPassword={onResetPassword}
      onSubmit={handleSubmit}
      onChange={onChange}
      inProgress={saveContactDetailsInProgress}
      ready={contactDetailsChanged}
      sendVerificationEmailInProgress={sendVerificationEmailInProgress}
      sendVerificationEmailError={sendVerificationEmailError}
      resetPasswordInProgress={resetPasswordInProgress}
      resetPasswordError={resetPasswordError}
      userTypeConfig={userTypeConfig}
    />
  ) : null;

  const title = intl.formatMessage({ id: 'ContactDetailsPage.title' });

  const showManageListingsLink = showCreateListingLinkForUser(config as any, currentUser);
  const { showPayoutDetails, showPaymentMethods } = showPaymentDetailsForUser(config as any, currentUser);
  const accountSettingsNavProps = {
    currentPage: 'ContactDetailsPage',
    showPaymentMethods,
    showPayoutDetails,
  };

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled}>
      <LayoutSideNavigation
        topbar={
          <>
            {TopbarContainerComponent && <TopbarContainerComponent
              desktopClassName={css.desktopTopbar}
              mobileClassName={css.mobileTopbar}
            />}
            <UserNav
              currentPage="ContactDetailsPage"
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
            <FormattedMessage id="ContactDetailsPage.heading" />
          </H3>
          {contactInfoForm}
        </div>
      </LayoutSideNavigation>
    </Page>
  );
};

const mapStateToProps = (state: any) => {
  // Topbar needs user info.
  const { currentUser, sendVerificationEmailInProgress, sendVerificationEmailError } = state.user;
  const {
    saveEmailError,
    savePhoneNumberError,
    saveContactDetailsInProgress,
    contactDetailsChanged,
    resetPasswordInProgress,
    resetPasswordError,
  } = state.ContactDetailsPage;
  return {
    saveEmailError,
    savePhoneNumberError,
    saveContactDetailsInProgress,
    currentUser,
    contactDetailsChanged,
    scrollingDisabled: isScrollingDisabled(state),
    sendVerificationEmailInProgress,
    sendVerificationEmailError,
    resetPasswordInProgress,
    resetPasswordError,
  };
};

const mapDispatchToProps = (dispatch: any) => ({
  onChange: () => dispatch(saveContactDetailsClear()),
  onResendVerificationEmail: () => dispatch(sendVerificationEmail()),
  onSubmitContactDetails: (values: any) => dispatch(saveContactDetails(values)),
  onResetPassword: (values: any) => dispatch(resetPassword(values)),
});

const ContactDetailsPage = compose(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(ContactDetailsPageComponent);

export default ContactDetailsPage;