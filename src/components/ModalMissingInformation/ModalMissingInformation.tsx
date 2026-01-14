import React, { Component, ReactNode } from 'react';
import classNames from 'classnames';

import { useRouteConfiguration } from '../../context/routeConfigurationContext';

import { FormattedMessage } from '../../util/reactIntl';
import { ensureCurrentUser } from '../../util/data';
import { isUserAuthorized } from '../../util/userHelpers';
import { pathByRouteName } from '../../util/routes';
import type { CurrentUser } from '../../util/data';
import type { User as SDKUser } from '@vansite/ts-sharetribe-flex-sdk';

import { Modal } from '../../components';

import EmailReminder from './EmailReminder';
import css from './ModalMissingInformation.module.css';

const MISSING_INFORMATION_MODAL_WHITELIST = [
  'LoginPage',
  'SignupPage',
  'ContactDetailsPage',
  'EmailVerificationPage',
  'PasswordResetPage',
  'StripePayoutPage',
];

const EMAIL_VERIFICATION = 'EMAIL_VERIFICATION';

// Accept both CurrentUser and SDK User types
type UserLike = CurrentUser | SDKUser<false> | SDKUser<any> | null | undefined;

// Minimal user interface needed for modal logic
interface CurrentUserForModal {
  id?: string;
  attributes?: {
    emailVerified?: boolean;
  };
}

interface ModalMissingInformationProps {
  rootClassName?: string;
  className?: string;
  containerClassName?: string;
  currentUser?: UserLike;
  sendVerificationEmailInProgress: boolean;
  sendVerificationEmailError?: any;
  onManageDisableScrolling: (id: string | undefined, disabled: boolean) => void;
  onResendVerificationEmail: () => void;
  location: { pathname: string; search: string; hash: string; state?: any };
  routeConfiguration: any[];
  currentUserHasListings?: boolean;
  currentUserHasOrders?: boolean;
}

interface ModalMissingInformationState {
  showMissingInformationReminder: string | null;
  hasSeenMissingInformationReminder: boolean;
}

class ModalMissingInformation extends Component<
  ModalMissingInformationProps,
  ModalMissingInformationState
> {
  constructor(props: ModalMissingInformationProps) {
    super(props);

    this.state = {
      showMissingInformationReminder: null,
      hasSeenMissingInformationReminder: false,
    };
    this.handleMissingInformationReminder = this.handleMissingInformationReminder.bind(this);
  }

  componentDidUpdate() {
    const { currentUser, currentUserHasListings, currentUserHasOrders, location } = this.props;
    // Extract needed properties safely without using ensureCurrentUser
    const user: CurrentUserForModal = {
      id: currentUser?.id?.uuid || '',
      attributes: {
        emailVerified: (currentUser?.attributes as any)?.emailVerified,
      },
    };
    this.handleMissingInformationReminder(
      user,
      currentUserHasListings,
      currentUserHasOrders,
      location
    );
  }

  handleMissingInformationReminder(
    currentUser: CurrentUserForModal,
    currentUserHasListings?: boolean,
    currentUserHasOrders?: boolean,
    newLocation?: { pathname: string; search: string; hash: string; state?: any }
  ) {
    const routes = this.props.routeConfiguration;
    const whitelistedPaths = MISSING_INFORMATION_MODAL_WHITELIST.map(page =>
      pathByRouteName(page, routes)
    );

    // Is the current page whitelisted?
    const isPageWhitelisted = newLocation?.pathname
      ? whitelistedPaths.includes(newLocation.pathname)
      : false;

    // Track if path changes inside Page level component
    const pathChanged =
      newLocation?.pathname !== this.props.location.pathname;
    const notRemindedYet =
      !this.state.showMissingInformationReminder && !this.state.hasSeenMissingInformationReminder;

    // Is the reminder already shown on current page
    const showOnPathChange = notRemindedYet || pathChanged;

    if (!isPageWhitelisted && showOnPathChange) {
      // Emails are sent when order is initiated
      // Customer is likely to get email soon when she books something
      // Provider email should work - she should get an email when someone books a listing
      const hasOrders = currentUserHasOrders === true;
      const hasListingsOrOrders = currentUserHasListings || hasOrders;

      const emailUnverified = currentUser?.id && currentUser?.attributes?.emailVerified === false;
      const emailVerificationNeeded = hasListingsOrOrders && emailUnverified;

      // Show reminder
      if (emailVerificationNeeded) {
        this.setState({ showMissingInformationReminder: EMAIL_VERIFICATION });
      }
    }
  }

  render() {
    const {
      rootClassName,
      className,
      containerClassName,
      currentUser,
      sendVerificationEmailInProgress,
      sendVerificationEmailError,
      onManageDisableScrolling,
      onResendVerificationEmail,
    } = this.props;

    const user = ensureCurrentUser(currentUser as any);
    const classes = classNames(rootClassName || css.root, className);

    let content: ReactNode | null = null;

    const currentUserLoaded = user && user.id;
    if (currentUserLoaded && isUserAuthorized(currentUser as any)) {
      if (this.state.showMissingInformationReminder === EMAIL_VERIFICATION) {
        content = (
          <EmailReminder
            className={classes}
            user={user as any}
            onResendVerificationEmail={onResendVerificationEmail}
            sendVerificationEmailInProgress={sendVerificationEmailInProgress}
            sendVerificationEmailError={sendVerificationEmailError}
          />
        );
      }
    }

    const closeButtonMessage = (
      <FormattedMessage id="ModalMissingInformation.closeVerifyEmailReminder" />
    );

    return (
      <Modal
        id="MissingInformationReminder"
        containerClassName={containerClassName}
        isOpen={!!this.state.showMissingInformationReminder}
        onClose={() => {
          this.setState({
            showMissingInformationReminder: null,
            hasSeenMissingInformationReminder: true,
          });
        }}
        usePortal
        onManageDisableScrolling={onManageDisableScrolling}
        closeButtonMessage={closeButtonMessage}
      >
        {content}
      </Modal>
    );
  }
}

/**
 * Modal that tells user that they have not saved all the information the service needs.
 * This is used to remind user that they need to verify their email address.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.containerClassName overwrite components own css.container
 * @param {string} props.id
 * @param {Object} props.currentUser API entity
 * @param {Function} props.onManageDisableScrolling
 * @param {Object?} props.sendVerificationEmailError
 * @param {boolean} props.sendVerificationEmailInProgress
 * @returns {JSX.Element} Modal element if user needs to be reminded
 */
interface EnhancedModalMissingInformationProps {
  id?: string;
  rootClassName?: string;
  className?: string;
  containerClassName?: string;
  currentUser?: CurrentUser | SDKUser<false> | null;
  sendVerificationEmailInProgress: boolean;
  sendVerificationEmailError?: any;
  onManageDisableScrolling: (id: string | undefined, disabled: boolean) => void;
  onResendVerificationEmail: () => void;
  location: { pathname: string; search: string; hash: string; state?: any };
  currentUserHasListings?: boolean;
  currentUserHasOrders?: boolean;
}

const EnhancedModalMissingInformation = (props: EnhancedModalMissingInformationProps) => {
  const routeConfiguration = useRouteConfiguration();

  return <ModalMissingInformation routeConfiguration={routeConfiguration || []} {...props} />;
};

export default EnhancedModalMissingInformation;
