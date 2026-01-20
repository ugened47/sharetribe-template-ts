import React from 'react';
import { useIntl } from '../../../util/reactIntl';
import { formatCurrencyMajorUnit } from '../../../util/currency';

import IntegerRangeFilter from '../IntegerRangeFilter/IntegerRangeFilter';

const RADIX = 10;

interface PriceRangeValues {
  minPrice: number;
  maxPrice: number;
}

const hasValue = (value: number | null): boolean => value != null;

const getPriceQueryParamName = (queryParamNames: string[] | string): string => {
  return Array.isArray(queryParamNames)
    ? queryParamNames[0]
    : typeof queryParamNames === 'string'
    ? queryParamNames
    : 'price';
};

// Parse value, which should look like "0,1000"
const parse = (priceRange: string): PriceRangeValues | null => {
  const [minPrice, maxPrice] = !!priceRange
    ? priceRange.split(',').map(v => Number.parseInt(v, RADIX))
    : [];
  // Note: we compare to null, because 0 as minPrice is falsy in comparisons.
  return !!priceRange && hasValue(minPrice) && hasValue(maxPrice) ? { minPrice, maxPrice } : null;
};

interface PriceFilterProps {
  showAsPopup?: boolean;
  marketplaceCurrency: string;
  label: React.ReactNode;
  initialValues?: {
    [key: string]: string;
  };
  queryParamNames: string[] | string;
  min?: number;
  max?: number;
  step?: number;
  onSubmit: (values: any) => void;
  getAriaLabel?: (label: React.ReactNode, values: string) => string;
  className?: string;
  rootClassName?: string;
  id: string;
  name: string;
}

/**
 * PriceFilter component
 *
 * @component
 * @param {Object} props
 * @param {boolean} [props.showAsPopup] - Whether to show the filter as a popup
 * @param {string} props.marketplaceCurrency - The marketplace currency (e.g. 'USD')
 * @param {intlShape} props.intl - The intl object
 * @returns {JSX.Element}
 */
const PriceFilter: React.FC<PriceFilterProps> = props => {
  const {
    marketplaceCurrency,
    label,
    initialValues,
    queryParamNames,
    getAriaLabel = () => '',
    ...rest
  } = props;
  const intl = useIntl();

  // Format function to convert minValue and maxValue to currency strings
  const formatValidRangeValues = (rangeValues: { minValue?: number; maxValue?: number }): { minValue?: string; maxValue?: string } => {
    const minValue = rangeValues.minValue ?? null;
    const maxValue = rangeValues.maxValue ?? null;
    return hasValue(minValue) && hasValue(maxValue)
      ? {
          minValue: formatCurrencyMajorUnit(intl, marketplaceCurrency, String(minValue!)),
          maxValue: formatCurrencyMajorUnit(intl, marketplaceCurrency, String(maxValue!)),
        }
      : {};
  };

  const priceQueryParam = getPriceQueryParamName(queryParamNames);
  const initialPrice = initialValues?.[priceQueryParam]
    ? parse(initialValues[priceQueryParam])
    : null;
  const { minPrice, maxPrice } = initialPrice || {};

  const hasInitialValues = initialValues && hasValue(minPrice ?? null) && hasValue(maxPrice ?? null);

  const formattedRangeForAriaLabel = hasInitialValues
    ? `${formatCurrencyMajorUnit(intl, marketplaceCurrency, String(minPrice!))} - ${formatCurrencyMajorUnit(
        intl,
        marketplaceCurrency,
        String(maxPrice!)
      )}`
    : '';
  const labelWithRange = hasInitialValues
    ? intl.formatMessage(
        { id: 'PriceFilter.labelSelectedButton' },
        {
          minPrice: formatCurrencyMajorUnit(intl, marketplaceCurrency, String(minPrice!)),
          maxPrice: formatCurrencyMajorUnit(intl, marketplaceCurrency, String(maxPrice!)),
        }
      )
    : label;

  const currentLabel = rest.showAsPopup ? labelWithRange : label;

  const getLabelForRangeInput = (priceInMajorUnit: number, handleName: string) => {
    const formattedPrice = formatCurrencyMajorUnit(intl, marketplaceCurrency, String(priceInMajorUnit));
    return intl.formatMessage(
      { id: 'PriceFilter.screenreader.rangeHandle' },
      { formattedPrice, currency: marketplaceCurrency, handle: handleName }
    );
  };

  return (
    <IntegerRangeFilter
      label={currentLabel}
      initialValues={initialValues}
      formatValidRangeValues={formatValidRangeValues as any}
      queryParamNames={priceQueryParam}
      getLabelForRangeInput={getLabelForRangeInput}
      getAriaLabel={() => getAriaLabel(label, formattedRangeForAriaLabel)}
      min={rest.min ?? 0}
      max={rest.max ?? 1000}
      step={rest.step ?? 1}
      {...rest}
    />
  );
};

export default PriceFilter;
