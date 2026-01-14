import React, { useState } from 'react';
import { Field } from 'react-final-form';
import { FieldArray } from 'react-final-form-arrays';
import Decimal from 'decimal.js';
import classNames from 'classnames';

// Import configs and util modules
import appSettings from '../../../../config/settings';
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { createSlug } from '../../../../util/urlHelpers';
import { isPriceVariationsEnabled } from '../../../../util/configHelpers';
import * as validators from '../../../../util/validators';
import { formatMoney } from '../../../../util/currency';
import { FIXED } from '../../../../transactions/transaction';

// Import shared components
import {
  FieldCurrencyInput,
  FieldTextInput,
  IconDelete,
  InlineTextButton,
  ValidationError,
} from '../../../../components';

// Import modules from this directory
import css from './BookingPriceVariants.module.css';

const { Money } = sdkTypes;

const MAX_HOURS_FOR_BOOKING_DURATION = 12;
const MINUTES_FOR_BOOKING_DURATION = [0, 15, 30, 45];

const getDurationInMinutes = (hours = 0, minutes = 0) => {
  if (hours === 0 && minutes === 0) {
    return 0;
  }
  return new Decimal(hours)
    .times(60)
    .plus(minutes)
    .toNumber();
};

const getDurationFactors = (durationInMinutes: number) => {
  const hours = Math.floor(durationInMinutes / 60);
  const minutes = durationInMinutes % 60;
  return [hours, minutes];
};

const setDefault = (value: any, defaultValue: any) => (value != null ? value : defaultValue);

/**
 * Get the initial values for the price variants.
 *
 * @param {Object} props - The props given to the panel component.
 * @param {Object} props.listing - The listing entity.
 * @param {boolean} isUsingBookingPriceVariations - Whether the booking price variations are enabled.
 * @returns {Object} An object including the priceVariants array or an empty object.
 */
export const getInitialValuesForPriceVariants = (props: any, isUsingBookingPriceVariations: boolean) => {
  const { listing } = props;
  const { price, publicData } = listing?.attributes || {};
  const { unitType, priceVariants = [] } = publicData || {};

  const hasPriceVariants = priceVariants.length > 0;
  const isFixedUnitType = unitType === FIXED;

  const variants = hasPriceVariants
    ? priceVariants.map((variant: any) => {
        const nameMaybe = variant.name ? { name: variant.name } : {};
        const bookingLengthInMinutes = setDefault(variant.bookingLengthInMinutes, 60);
        const bookingLengthInMinutesMaybe = isFixedUnitType ? { bookingLengthInMinutes } : {};
        const priceInSubunits = setDefault(variant.priceInSubunits, null);
        return {
          ...nameMaybe,
          ...bookingLengthInMinutesMaybe,
          price: priceInSubunits ? new Money(priceInSubunits, price.currency) : null,
        };
      })
    : isFixedUnitType
    ? [{ name: null, price: null, bookingLengthInMinutes: 60 }]
    : isUsingBookingPriceVariations && !!price
    ? [{ name: null, price }]
    : [{ name: null, price: null }];

  return variants ? { priceVariants: variants } : {};
};

const isEmpty = (value: any) => {
  const isNullish = value == null;
  const isZeroLength = value?.hasOwnProperty('length') && value?.length === 0;
  return isNullish || isZeroLength;
};

const isPropertyMissing = (variants: any[], property: string) =>
  variants.some((variant: any) => isEmpty(variant[property]));

const slugify = (value: string) => createSlug(value || '');
const areNamesUnique = (names: string[]) => {
  const slugs = names.map(slugify);
  const uniqueNames = new Set(slugs);
  return uniqueNames.size === slugs.length;
};

/**
 * Format the submitted values so that they include the priceVariants array, if it's enabled.
 *
 * @param {Object} values - The submitted form values.
 * @param {Object} publicData - The public data of the listing.
 * @param {string} unitType - The unit type of the listing from publicData.
 * @param {Object} listingTypeConfig - The listing type config.
 * @returns {Object} The formatted values.
 */
export const handleSubmitValuesForPriceVariants = (
  values: any,
  publicData: any,
  unitType: string,
  listingTypeConfig: any
) => {
  const { priceVariants } = values;
  const hasPriceVariants = priceVariants.length > 0;
  // Note: publicData contains priceVariationsEnabled if listing is created with priceVariations enabled.
  const isPriceVariationsInUse = isPriceVariationsEnabled(publicData, listingTypeConfig);

  const isFixedUnitType = unitType === FIXED;

  if (hasPriceVariants && isPriceVariationsInUse) {
    if (isPropertyMissing(priceVariants, 'name')) {
      throw new Error('Price variants must have a name');
    }
    if (isPropertyMissing(priceVariants, 'price')) {
      throw new Error('Price variants must have a price');
    }
  } else if (hasPriceVariants && isFixedUnitType) {
    if (isPropertyMissing(priceVariants, 'bookingLengthInMinutes')) {
      throw new Error('Price variants must have a booking length');
    }
  }

  const shouldIncludeName = isPriceVariationsInUse || priceVariants?.length > 1;
  const firstPrice = priceVariants?.[0]?.price;
  const firstPriceInSubUnits = firstPrice?.amount;
  const currency = firstPrice?.currency;

  const lowestPrice = priceVariants.reduce((priceInSubUnits: number, variant: any) => {
    return priceInSubUnits < variant?.price?.amount ? priceInSubUnits : variant.price?.amount;
  }, firstPriceInSubUnits);
  const price = new Money(lowestPrice, currency);

  return isFixedUnitType || hasPriceVariants
    ? {
        price,
        publicData: {
          ...publicData,
          priceVariants: priceVariants.map((variant: any) => {
            const { name, bookingLengthInMinutes, price: variantPrice } = variant;
            const nameMaybe = shouldIncludeName && name ? { name } : {};
            const bookingLengthInMinutesMaybe = isFixedUnitType ? { bookingLengthInMinutes } : {};
            return {
              ...nameMaybe,
              priceInSubunits: variantPrice.amount,
              ...bookingLengthInMinutesMaybe,
            };
          }),
        },
      }
    : {};
};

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

interface FieldBookingLengthProps {
  name: string;
  className?: string;
  rootClassName?: string;
  label?: string;
  idPrefix: string;
  intl: any;
  [key: string]: any;
}

interface FieldBookingLengthInnerProps {
  input: any;
  meta: any;
  idPrefix: string;
  intl: any;
}

const FieldBookingLengthInner: React.FC<FieldBookingLengthInnerProps> = ({ input, meta, idPrefix, intl }) => {
  const [factors, setFactors] = useState(getDurationFactors(input?.value));
  const [hours, minutes] = factors;
  const { valid, invalid, touched, error } = meta;

  const getHoursOptionLabel = (hours: number) =>
    intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.hoursOption' }, { hours });
  const getMinutesOptionLabel = (minutes: number) =>
    intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.minutesOption' }, { minutes });

  const toHourOption = (_: unknown, i: number) => ({ key: i, label: getHoursOptionLabel(i) });
  const optionsHours = Array.from({ length: MAX_HOURS_FOR_BOOKING_DURATION }, toHourOption);
  const toMinuteOption = (minutes: number) => ({ key: minutes, label: getMinutesOptionLabel(minutes) });
  const optionsMinutes = MINUTES_FOR_BOOKING_DURATION.map(toMinuteOption);

  const handleHoursChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newHours = Number(e.target.value);
    const bookingLengthInMinutes = getDurationInMinutes(newHours, minutes);
    setFactors([newHours, minutes]);
    input.onChange(bookingLengthInMinutes);
  };
  const handleMinutesChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newMinutes = Number(e.target.value);
    const bookingLengthInMinutes = getDurationInMinutes(hours, newMinutes);
    setFactors([hours, newMinutes]);
    input.onChange(bookingLengthInMinutes);
  };

  const hasError = touched && invalid && error;
  const selectClasses = classNames(css.select, {
    [css.selectSuccess]: valid,
    [css.selectError]: hasError,
  });

  return (
    <div className={css.root}>
      <label>
        {intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.bookingLengthLabel' })}
      </label>

      <div className={css.selects}>
        <select
          id={`${idPrefix}_hours`}
          name={`${input.name}.hours`}
          className={selectClasses}
          onChange={handleHoursChange}
          onBlur={input.onBlur}
          value={hours}
        >
          {optionsHours.map(option => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          id={`${idPrefix}_minutes`}
          name={`${input.name}.minutes`}
          className={selectClasses}
          onChange={handleMinutesChange}
          onBlur={input.onBlur}
          value={minutes}
        >
          {optionsMinutes.map(option => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <ValidationError fieldMeta={meta} />
    </div>
  );
};

const FieldBookingLength = (props: FieldBookingLengthProps) => {
  const { name, className, rootClassName, label, idPrefix, intl, ...rest } = props;

  const classes = classNames(rootClassName || css.root, className);

  return (
    <Field name={name} {...rest}>
      {({ input, meta }: any) => (
        <FieldBookingLengthInner input={input} meta={meta} idPrefix={idPrefix} intl={intl} />
      )}
    </Field>
  );
};

interface PriceVariantProps {
  name: string;
  idPrefix: string;
  unitType: string;
  listingMinimumPriceSubUnits: number;
  marketplaceCurrency: string;
  isPriceVariationsInUse: boolean;
  showDeleteButton: boolean;
  onRemovePriceVariant: () => void;
  priceVariantNames: string[];
  currentIndex: number;
  formApi: any;
  intl: any;
}

const PriceVariant = (props: PriceVariantProps) => {
  const {
    name,
    idPrefix,
    unitType,
    listingMinimumPriceSubUnits,
    marketplaceCurrency,
    isPriceVariationsInUse,
    showDeleteButton,
    onRemovePriceVariant,
    priceVariantNames,
    currentIndex,
    formApi,
    intl,
  } = props;

  const priceValidators = getPriceValidators(
    listingMinimumPriceSubUnits,
    marketplaceCurrency,
    intl
  );

  const requiredValidator = validators.required(
    intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.nameRequired' })
  );

  // Get error message when name is not unique.
  // Note: name and slug are passed as arguments, so it's possible to use an explicit message like:
  // "EditListingPricingForm.priceVariant.nameMustBeUnique": "The name, \"{name}\", must be unique when converted to a URL-friendly identifier. Another price variation already uses \"{slug}\".",
  const getUniqueNameRequiredMessage = (name: string, slug: string) =>
    intl.formatMessage(
      { id: 'EditListingPricingForm.priceVariant.nameMustBeUnique' },
      { name, slug }
    );

  // Validate name only when the variant is active (on focus)
  const formState = formApi.getState();
  const isVariantActive = formState.active === `${name}.name`;
  const hasNoActiveField = formState.active == null;
  const uniqueValidator = validators.uniqueString(
    currentIndex,
    priceVariantNames,
    getUniqueNameRequiredMessage,
    slugify
  );
  const validate =
    isVariantActive || hasNoActiveField
      ? validators.composeValidators(
          requiredValidator,
          uniqueValidator
        )
      : requiredValidator;

  return (
    <div className={css.priceVariant}>
      {isPriceVariationsInUse ? (
        <FieldTextInput
          id={`${idPrefix}_name`}
          name={`${name}.name`}
          label={intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.name' })}
          placeholder={intl.formatMessage({
            id: 'EditListingPricingForm.priceVariant.nameInputPlaceholder',
          })}
          validate={validate}
        />
      ) : null}

      <FieldCurrencyInput
        id={`${idPrefix}_price`}
        name={`${name}.price`}
        label={intl.formatMessage(
          { id: 'EditListingPricingForm.priceVariant.pricePerProduct' },
          { unitType }
        )}
        placeholder={intl.formatMessage({
          id: 'EditListingPricingForm.priceVariant.priceInputPlaceholder',
        })}
        currencyConfig={appSettings.getCurrencyFormatting(marketplaceCurrency) as any}
        validate={priceValidators}
      />

      {unitType === FIXED ? (
        <FieldBookingLength
          name={`${name}.bookingLengthInMinutes`}
          idPrefix={idPrefix}
          intl={intl}
          validate={validators.numberAtLeast(
            intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.bookingLengthRequired' }),
            15
          )}
        />
      ) : null}

      {isPriceVariationsInUse && showDeleteButton ? (
        <InlineTextButton
          className={css.fieldArrayDelete}
          type="button"
          onClick={onRemovePriceVariant}
        >
          <span>
            <IconDelete rootClassName={css.deleteIcon} />
            <FormattedMessage id="EditListingPricingForm.priceVariant.delete" />
          </span>
        </InlineTextButton>
      ) : null}
    </div>
  );
};

// NOTE: we'll create unique keys for each price variant
// This is needed because React virtual DOM needs to map with real DOM elements through unique keys.
// https://github.com/final-form/react-final-form-arrays/issues/116
const initVariantKeys = (initialLengthOfPriceVariants: number) => {
  const counter = initialLengthOfPriceVariants || 0;
  const keys =
    counter > 0
      ? [...Array(initialLengthOfPriceVariants)].map((_, i: number) => {
          return `variantKey_${i}`;
        })
      : [];
  return [counter, keys];
};

const addNewVariantKey = (setVariantKeys: any) => {
  setVariantKeys((data: any) => [
    data[0] + 1,
    [...data[1], `variantKey_${data[0]}`],
  ]);
};

const removeVariantKey = (setVariantKeys: any, index: number) => {
  setVariantKeys((data: any) => [
    data[0],
    [...data[1].slice(0, index), ...data[1].slice(index + 1)],
  ]);
};

interface BookingPriceVariantsProps {
  formId?: string;
  formApi?: any;
  unitType: string;
  listingMinimumPriceSubUnits?: number;
  initialLengthOfPriceVariants: number;
  marketplaceCurrency: string;
  isPriceVariationsInUse?: boolean;
}

/**
 * The BookingPriceVariants component.
 *
 * @component
 * @param {BookingPriceVariantsProps} props
 * @returns {JSX.Element}
 */
export const BookingPriceVariants = (props: BookingPriceVariantsProps) => {
  const intl = useIntl();
  // NOTE: we'll create unique keys for each price variant
  // This is needed because React virtual DOM needs to map with real DOM elements through unique keys.
  // https://github.com/final-form/react-final-form-arrays/issues/116
  const [data, setVariantKeys] = useState(initVariantKeys(props.initialLengthOfPriceVariants));
  const [counter, variantKeys] = data as [number, string[]];

  const {
    formId = 'EditListingPricingForm',
    formApi,
    unitType,
    listingMinimumPriceSubUnits = 0,
    isPriceVariationsInUse,
    marketplaceCurrency,
  } = props;

  return (
    <FieldArray
      name="priceVariants"
      validate={validators.composeValidators(
        validators.nonEmptyArray(
          intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.required' })
        )
      )}
    >
      {({ fields }: any) => {
        const priceVariantNames = fields?.value?.map((field: any) => field.name);
        return (
          <>
            {fields?.length === 0 ? (
              <div className={css.noPriceVariant}>
                <div className={css.error}>
                  {intl.formatMessage({ id: 'EditListingPricingForm.priceVariant.required' })}
                </div>
                <InlineTextButton
                  className={css.addPriceVariantButton}
                  onClick={() => {
                    const initialPriceVariantValues =
                      unitType === FIXED && isPriceVariationsInUse
                        ? { name: null, price: null, bookingLengthInMinutes: 60 }
                        : unitType === FIXED
                        ? { price: null, bookingLengthInMinutes: 60 }
                        : { name: null, price: null };
                    fields.push(initialPriceVariantValues);
                    addNewVariantKey(setVariantKeys); // Handle unique keys for each array item.
                  }}
                >
                  <FormattedMessage id="EditListingPricingForm.priceVariant.addPriceVariant" />
                </InlineTextButton>
              </div>
            ) : null}

            <div className={css.priceVariants}>
              {fields.map((name: string, index: number) => {
                return (
                  <PriceVariant
                    key={variantKeys[index]}
                    name={name}
                    formApi={formApi}
                    unitType={unitType}
                    isPriceVariationsInUse={isPriceVariationsInUse || fields?.length > 1}
                    idPrefix={`${formId}_${index}`}
                    onRemovePriceVariant={() => {
                      fields.remove(index);
                      removeVariantKey(setVariantKeys, index); // Handle unique keys for each array item.
                    }}
                    listingMinimumPriceSubUnits={listingMinimumPriceSubUnits}
                    marketplaceCurrency={marketplaceCurrency}
                    showDeleteButton={fields?.length > 1}
                    priceVariantNames={priceVariantNames}
                    currentIndex={index}
                    intl={intl}
                  />
                );
              })}

              {areNamesUnique(priceVariantNames) ? null : (
                <div className={css.smallError}>
                  {intl.formatMessage({
                    id: 'EditListingPricingForm.priceVariant.variationNamesMustBeUnique',
                  })}
                </div>
              )}
            </div>

            {isPriceVariationsInUse && fields?.length < 20 ? (
              <div className={css.addPriceVariants}>
                <InlineTextButton
                  className={css.addPriceVariantButton}
                  type="button"
                  onClick={() => {
                    const initialPriceVariantValues =
                      unitType === FIXED && isPriceVariationsInUse
                        ? { name: null, price: null, bookingLengthInMinutes: 60 }
                        : unitType === FIXED
                        ? { price: null, bookingLengthInMinutes: 60 }
                        : { name: null, price: null };
                    fields.push(initialPriceVariantValues);
                    addNewVariantKey(setVariantKeys); // Handle unique keys for each array item.
                  }}
                >
                  <FormattedMessage id="EditListingPricingForm.priceVariant.addPriceVariant" />
                </InlineTextButton>
              </div>
            ) : null}
          </>
        );
      }}
    </FieldArray>
  );
};

export default BookingPriceVariants;