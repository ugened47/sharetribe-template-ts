import React from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';
import { IntlShape } from 'react-intl';

// Import contexts and util modules
import appSettings from '../../../config/settings';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { propTypes } from '../../../util/types';
import { FormattedMessage, intlShape } from '../../../util/reactIntl';
import { formatMoney } from '../../../util/currency';
import * as validators from '../../../util/validators';

// Import shared components
import {
  FieldCurrencyInput,
  FieldTextInput,
  Form,
  Heading,
  NamedLink,
  PrimaryButton,
} from '../../../components';

import css from './MakeOfferForm.module.css';

const { Money } = sdkTypes;

interface FinePrintProps {
  stripeConnected: boolean;
}

const FinePrint: React.FC<FinePrintProps> = ({ stripeConnected }) => {
  if (stripeConnected) {
    return (
      <div className={css.finePrint}>
        <FormattedMessage id="MakeOfferPage.finePrint" />
      </div>
    );
  }

  const payoutDetailsWarningLink = (
    <NamedLink name="StripePayoutPage">
      <FormattedMessage id="MakeOfferPage.payoutDetailsWarningLink" />
    </NamedLink>
  );

  return (
    <div className={css.finePrint}>
      <FormattedMessage
        id="MakeOfferPage.payoutDetailsWarning"
        values={{ payoutDetailsWarningLink }}
      />
    </div>
  );
};

interface MakeOfferFormProps {
  intl: IntlShape;
  config: {
    currency: string;
    listingMinimumPriceSubUnits: number;
  };
  price?: { amount: string; currency: string } | null;
  stripeConnected: boolean;
  errorMessageComponent: React.FC<{ error: any }>;
  makeOfferError?: any;
  onSubmit: (values: { offer: { amount: string; currency: string }; providerDefaultMessage?: string }) => void;
}

const getPriceValidators = (
  listingMinimumPriceSubUnits: number,
  marketplaceCurrency: string,
  intl: IntlShape
) => {
  const quoteRequiredMsgId = { id: 'MakeOfferPage.quoteRequired' };
  const quoteRequiredMsg = intl.formatMessage(quoteRequiredMsgId);
  const quoteRequired = validators.required(quoteRequiredMsg);

  const minPriceRaw = new Money(listingMinimumPriceSubUnits, marketplaceCurrency);
  const minPrice = formatMoney(intl, minPriceRaw as any);
  const quoteTooLowMsgId = { id: 'MakeOfferPage.quoteTooLow' };
  const quoteTooLowMsg = intl.formatMessage(quoteTooLowMsgId, { minPrice });
  const minQuoteRequired = validators.moneySubUnitAmountAtLeast(
    quoteTooLowMsg,
    listingMinimumPriceSubUnits
  );

  return listingMinimumPriceSubUnits
    ? validators.composeValidators(quoteRequired as any, minQuoteRequired as any)
    : quoteRequired;
};

/**
 * Make offer step in the default-negotiation process.
 * It's provider's job to make offer for "request" type of listings.
 */
export const MakeOfferForm: React.FC<MakeOfferFormProps> = props => {
  const {
    intl,
    config,
    price,
    stripeConnected,
    errorMessageComponent: ErrorMessage,
    makeOfferError,
    onSubmit,
  } = props;

  const initialValuesMaybe = price ? { offer: price } : {};

  const marketplaceCurrency = config.currency;
  const priceValidators = getPriceValidators(
    config.listingMinimumPriceSubUnits,
    marketplaceCurrency,
    intl
  );

  return (
    <FinalForm
      initialValues={initialValuesMaybe}
      onSubmit={onSubmit}
      render={formRenderProps => {
        const {
          rootClassName,
          className,
          submitButtonWrapperClassName,
          formId,
          handleSubmit,
          inProgress,
          invalid,
          authorDisplayName,
        } = formRenderProps as any;

        const classes = classNames(rootClassName || css.root, className);
        const submitInProgress = inProgress;
        const submitDisabled = invalid || submitInProgress || !stripeConnected;

        return (
          <Form className={classes} onSubmit={handleSubmit} enforcePagePreloadFor="SaleDetailsPage">
            <div className={css.section}>
              <Heading as="h4" rootClassName={css.sectionHeading}>
                <FormattedMessage id="MakeOfferPage.quoteLabel" values={{ authorDisplayName }} />
              </Heading>

              <FieldCurrencyInput
                id={`${formId}quote`}
                name="quote"
                className={css.input}
                label={intl.formatMessage({
                  id: 'MakeOfferPage.quoteLabel',
                })}
                placeholder={intl.formatMessage(
                  {
                    id: 'MakeOfferPage.quotePlaceholder',
                  },
                  { marketplaceCurrency }
                )}
                currencyConfig={appSettings.getCurrencyFormatting(marketplaceCurrency) as any}
                validate={priceValidators}
              />

              <FieldTextInput
                className={css.fieldDefaultMessage}
                type="textarea"
                name="providerDefaultMessage"
                id={formId ? `${formId}.message` : 'message'}
                labelClassName={css.sectionHeading}
                label={intl.formatMessage({
                  id: 'MakeOfferPage.defaultMessageLabel',
                })}
                placeholder={intl.formatMessage(
                  {
                    id: 'MakeOfferPage.defaultMessagePlaceholder',
                  },
                  { authorDisplayName }
                )}
              />
            </div>

            <div className={submitButtonWrapperClassName}>
              <ErrorMessage error={makeOfferError} />
              <PrimaryButton type="submit" inProgress={submitInProgress} disabled={submitDisabled}>
                <FormattedMessage id="MakeOfferPage.submitButtonText" />
              </PrimaryButton>
              <FinePrint stripeConnected={stripeConnected} />
            </div>
          </Form>
        );
      }}
    />
  );
};

export default MakeOfferForm;
