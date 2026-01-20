import React from 'react';
import classNames from 'classnames';
import { Form as FinalForm } from 'react-final-form';

import { useConfiguration } from '../../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { propTypes } from '../../../util/types';
import { formatMoney } from '../../../util/currency';
import type { Money } from '../../../util/sdkLoader';
import { required } from '../../../util/validators';

import { FieldCurrencyInput, Form, Modal, Button } from '../../../components';

import IconPriceTag from './IconPriceTag';
import css from './MakeCounterOfferModal.module.css';

interface MakeCounterOfferFormProps {
  className?: string;
  rootClassName?: string;
  disabled?: boolean;
  handleSubmit?: (values: any) => void;
  onSubmit?: (values: any) => void;
  intl: any;
  formId?: string;
  invalid?: boolean;
  counterOfferSubmitted: boolean;
  counterOfferError: any;
  counterOfferInProgress: boolean;
  currencyConfig: any;
  currentOffer: typeof Money | null;
}

const MakeCounterOfferForm: React.FC<MakeCounterOfferFormProps> = (props) => (
  <FinalForm
    {...props as any}
    render={(fieldRenderProps) => {
      const {
        className,
        rootClassName,
        disabled,
        handleSubmit,
        intl,
        formId,
        invalid,
        counterOfferSubmitted,
        counterOfferError,
        counterOfferInProgress,
        currencyConfig,
        currentOffer,
      } = props;

      const errorMessageMaybe = counterOfferError ? (
        <FormattedMessage id="MakeCounterOfferForm.submitFailed" />
      ) : null;

      const classes = classNames(rootClassName || css.formRoot, className);
      const submitInProgress = counterOfferInProgress;
      const submitDisabled = invalid || disabled || submitInProgress;
      const currentOfferFormatted = currentOffer
        ? formatMoney(intl, currentOffer as any)
        : '$10.00';

      return (
        <Form className={classes} onSubmit={handleSubmit}>
          <FieldCurrencyInput
            className={css.counterOffer}
            id={formId ? `${formId}.counterOffer` : 'counterOffer'}
            name="counterOffer"
            label={intl.formatMessage({ id: 'MakeCounterOfferForm.offerLabel' })}
            placeholder={intl.formatMessage(
              { id: 'MakeCounterOfferForm.offerPlaceholder' },
              { currentOffer: currentOfferFormatted }
            )}
            currencyConfig={currencyConfig}
            validate={required(
              intl.formatMessage({ id: 'MakeCounterOfferForm.offerRequired' })
            )}
          />
          <p className={css.errorPlaceholder}>{errorMessageMaybe}</p>
          <Button
            className={css.submitButton}
            type="submit"
            inProgress={counterOfferInProgress}
            disabled={submitDisabled}
            ready={counterOfferSubmitted}
          >
            {intl.formatMessage({ id: 'MakeCounterOfferForm.submit' })}
          </Button>
        </Form>
      );
    }}
  />
);

// Show counter offer form
interface CounterOfferInfoProps {
  currentOffer: typeof Money | null;
  onMakeCounterOffer: (values: any) => void;
  counterOfferInProgress: boolean;
  counterOfferError: any;
  counterOfferSubmitted: boolean;
  intl: any;
  currencyConfig: any;
}

const CounterOfferInfo: React.FC<CounterOfferInfoProps> = (props) => {
  const config = useConfiguration();
  const marketplaceName = config.marketplaceName;
  const { onMakeCounterOffer, ...restOfProps } = props;

  return (
    <>
      <p className={css.modalTitle}>
        <FormattedMessage id="MakeCounterOfferModal.title" />
      </p>
      <p className={css.modalMessage}>
        <FormattedMessage
          id="MakeCounterOfferModal.description"
          values={{ marketplaceName }}
        />
      </p>
      <MakeCounterOfferForm onSubmit={onMakeCounterOffer} {...restOfProps} />
    </>
  );
};

/**
 * Make counter offer modal
 *
 * @component
 * @param {Object} props - The props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.rootClassName] - Custom class that extends the default class for the root element
 * @param {string} props.id - The id
 * @param {boolean} props.isOpen - Whether the modal is open
 * @param {Function} props.onCloseModal - The on close modal function
 * @param {Function} props.onManageDisableScrolling - The on manage disable scrolling function
 * @param {Function} props.onMakeCounterOffer - The on make counter offer function
 * @param {Object} props.currentOffer - The current offer
 * @param {boolean} props.counterOfferSubmitted - Whether the counter offer is submitted
 * @param {boolean} props.counterOfferInProgress - Whether the counter offer is in progress
 * @param {propTypes.error} props.counterOfferError - The counter offer error
 * @param {Object} props.currencyConfig - The currency configuration
 * @returns {JSX.Element} The MakeCounterOfferModal component
 */
interface MakeCounterOfferModalProps {
  className?: string;
  rootClassName?: string;
  id: string;
  isOpen?: boolean;
  onCloseModal: () => void;
  focusElementId?: string;
  onManageDisableScrolling: (componentId: string, disableScrolling: boolean) => void;
  onMakeCounterOffer: (values: any) => void;
  currentOffer: typeof Money | null;
  counterOfferSubmitted?: boolean;
  counterOfferInProgress?: boolean;
  counterOfferError?: any;
  currencyConfig: any;
}

const MakeCounterOfferModal: React.FC<MakeCounterOfferModalProps> = (props) => {
  const intl = useIntl();
  const {
    className,
    rootClassName,
    id,
    isOpen = false,
    onCloseModal,
    focusElementId,
    onManageDisableScrolling,
    onMakeCounterOffer,
    counterOfferSubmitted = false,
    counterOfferInProgress = false,
    counterOfferError,
    currencyConfig,
    currentOffer,
  } = props;
  const classes = classNames(rootClassName || css.root, className);

  return (
    <Modal
      id={id}
      containerClassName={classes}
      contentClassName={css.modalContent}
      isOpen={isOpen}
      onClose={onCloseModal}
      onManageDisableScrolling={onManageDisableScrolling}
      focusElementId={focusElementId}
      usePortal
    >
      <IconPriceTag className={css.modalIcon} />
      <CounterOfferInfo
        currentOffer={currentOffer}
        onMakeCounterOffer={onMakeCounterOffer}
        counterOfferInProgress={counterOfferInProgress}
        counterOfferError={counterOfferError}
        counterOfferSubmitted={counterOfferSubmitted}
        intl={intl}
        currencyConfig={currencyConfig}
      />
    </Modal>
  );
};

export default MakeCounterOfferModal;
