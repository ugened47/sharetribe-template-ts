import React from 'react';
import { Form as FinalForm, FormRenderProps } from 'react-final-form';
import arrayMutators from 'final-form-arrays';
import classNames from 'classnames';

// Import configs and util modules
import appSettings from '../../../../config/settings';
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import * as validators from '../../../../util/validators';
import { formatMoney } from '../../../../util/currency';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { FIXED, isBookingProcess } from '../../../../transactions/transaction';

// Import shared components
import { Button, Form, FieldCurrencyInput } from '../../../../components';

import BookingPriceVariants from './BookingPriceVariants';
import StartTimeInterval from './StartTimeInverval';

// Import modules from this directory
import css from './EditListingPricingForm.module.css';

const { Money } = sdkTypes;

const getPriceValidators = (listingMinimumPriceSubUnits: number, marketplaceCurrency: string, intl: any) => {
  const priceRequiredMsgId = { id: 'EditListingPricingForm.priceRequired' };
  const priceRequiredMsg = intl.formatMessage(priceRequiredMsgId);
  const priceRequired = validators.required(priceRequiredMsg);

  const minPriceRaw = new Money(listingMinimumPriceSubUnits, marketplaceCurrency);
  const minPrice = formatMoney(intl, minPriceRaw as any);
  const priceTooLowMsgId = { id: 'EditListingPricingForm.priceTooLow' };
  const priceTooLowMsg = intl.formatMessage(priceTooLowMsgId, { minPrice });
  const minPriceRequired = validators.moneySubUnitAmountAtLeast(
    priceTooLowMsg,
    listingMinimumPriceSubUnits
  );

  return listingMinimumPriceSubUnits
    ? validators.composeValidators(priceRequired, minPriceRequired)
    : priceRequired;
};

interface EditListingPricingFormInnerProps {
  formId?: string;
  form?: any;
  autoFocus?: boolean;
  className?: string;
  rootClassName?: string;
  disabled?: boolean;
  ready?: boolean;
  handleSubmit?: (e: React.FormEvent) => void;
  marketplaceCurrency?: string;
  unitType?: string;
  listingTypeConfig?: any;
  isPriceVariationsInUse?: boolean;
  listingMinimumPriceSubUnits?: number;
  invalid?: boolean;
  pristine?: boolean;
  saveActionMsg?: string;
  updated?: boolean;
  updateInProgress?: boolean;
  fetchErrors?: any;
  initialValues?: any;
  values?: any;
  intl: any;
}

const EditListingPricingFormInner: React.FC<EditListingPricingFormInnerProps> = (formRenderProps) => {
  const {
    formId = 'EditListingPricingForm',
    form: formApi,
    autoFocus,
    className,
    rootClassName,
    disabled,
    ready,
    handleSubmit,
    marketplaceCurrency,
    unitType,
    listingTypeConfig,
    isPriceVariationsInUse,
    listingMinimumPriceSubUnits = 0,
    invalid,
    pristine,
    saveActionMsg,
    updated,
    updateInProgress = false,
    fetchErrors,
    initialValues: formInitialValues,
    values: formValues,
    intl,
  } = formRenderProps;

  const priceValidators = getPriceValidators(
    listingMinimumPriceSubUnits || 0,
    marketplaceCurrency || 'USD',
    intl
  );

  const classes = classNames(rootClassName || css.root, className);
  const submitReady = (updated && pristine) || ready;
  const submitInProgress = updateInProgress;
  const submitDisabled = invalid || disabled || submitInProgress;
  const { transactionType } = listingTypeConfig || {};
  const { process } = transactionType || {};
  const isBooking = isBookingProcess(process);

  const isFixedLengthBooking = isBooking && unitType === FIXED;
  const isBookingPriceVariationsInUse = isBooking && isPriceVariationsInUse;
  const isUsingPriceVariants = isFixedLengthBooking || isBookingPriceVariationsInUse;

  return (
    <Form onSubmit={handleSubmit} className={classes}>
      <ErrorMessages fetchErrors={fetchErrors} />

      {isUsingPriceVariants ? (
        <BookingPriceVariants
          formId={formId}
          formApi={formApi}
          marketplaceCurrency={marketplaceCurrency || 'USD'}
          unitType={unitType || 'item'}
          isPriceVariationsInUse={isBookingPriceVariationsInUse}
          initialLengthOfPriceVariants={formInitialValues?.priceVariants?.length || 0}
          listingMinimumPriceSubUnits={listingMinimumPriceSubUnits}
        />
      ) : (
        <FieldCurrencyInput
          id={`${formId}price`}
          name="price"
          className={css.input}
          label={intl.formatMessage(
            { id: 'EditListingPricingForm.pricePerProduct' },
            { unitType }
          )}
          placeholder={intl.formatMessage({
            id: 'EditListingPricingForm.priceInputPlaceholder',
          })}
          currencyConfig={appSettings.getCurrencyFormatting(marketplaceCurrency || 'USD') as any}
          validate={priceValidators}
        />
      )}

      {isFixedLengthBooking ? (
        <StartTimeInterval
          name="startTimeInterval"
          idPrefix={`${formId}_startTimeInterval`}
          formValues={formValues}
          pristine={pristine || false}
        />
      ) : null}

      <Button
        className={css.submitButton}
        type="submit"
        inProgress={submitInProgress}
        disabled={submitDisabled}
        ready={submitReady}
      >
        {saveActionMsg}
      </Button>
    </Form>
  );
};

interface ErrorMessagesProps {
  fetchErrors?: any;
}

const ErrorMessages = (props: ErrorMessagesProps) => {
  const { fetchErrors } = props;
  const { updateListingError, showListingsError } = fetchErrors || {};

  return (
    <>
      {updateListingError ? (
        <p className={css.error}>
          <FormattedMessage id="EditListingPricingForm.updateFailed" />
        </p>
      ) : null}
      {showListingsError ? (
        <p className={css.error}>
          <FormattedMessage id="EditListingPricingForm.showListingFailed" />
        </p>
      ) : null}
    </>
  );
};

interface EditListingPricingFormProps {
  formId?: string;
  className?: string;
  rootClassName?: string;
  unitType: string;
  listingTypeConfig?: {
    priceVariations?: {
      enabled: boolean;
    };
    transactionType?: {
      process: string;
    };
  };
  marketplaceCurrency: string;
  listingMinimumPriceSubUnits?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  ready?: boolean;
  onSubmit: (values: any) => void;
  invalid?: boolean;
  pristine?: boolean;
  saveActionMsg?: string;
  updated?: boolean;
  updateInProgress?: boolean;
  fetchErrors?: any;
  initialValues?: any;
  values?: any;
  isPriceVariationsInUse?: boolean;
}

/**
 * The EditListingPricingForm component.
 *
 * @component
 * @param {EditListingPricingFormProps} props
 * @returns {JSX.Element}
 */
export const EditListingPricingForm = (props: EditListingPricingFormProps) => {
  const intl = useIntl();
  return (
    <FinalForm
      mutators={{ ...arrayMutators }}
      {...props}
      onSubmit={props.onSubmit || (() => Promise.resolve({}))}
      render={(formRenderProps: any) => <EditListingPricingFormInner {...formRenderProps} intl={intl} />}
    />
  );
};

export default EditListingPricingForm;