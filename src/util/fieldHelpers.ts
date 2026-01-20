// This util file is about user and listing fields.
// I.e. These are custom fields to data entities. They are added through the Marketplace Console.
// In the codebase, we also have React Final Form fields, which are wrapper around user inputs.

import {
  isPurchaseProcessAlias,
  isBookingProcessAlias,
  isNegotiationProcessAlias,
} from '../transactions/transaction';
import { SCHEMA_TYPE_MULTI_ENUM, SCHEMA_TYPE_TEXT, SCHEMA_TYPE_YOUTUBE } from './types';
import appSettings from '../config/settings';

const { stripeSupportedCurrencies, subUnitDivisors } = appSettings;

const keyMapping: Record<string, { wrapper: string; limitTo: string; ids: string }> = {
  userType: {
    wrapper: 'userTypeConfig',
    limitTo: 'limitToUserTypeIds',
    ids: 'userTypeIds',
  },
  listingType: {
    wrapper: 'listingTypeConfig',
    limitTo: 'limitToListingTypeIds',
    ids: 'listingTypeIds',
  },
  category: {
    wrapper: 'categoryConfig',
    limitTo: 'limitToCategoryIds',
    ids: 'categoryIds',
  },
};

interface EntityTypeRestrictions {
  isLimited: boolean;
  limitToIds: string[] | undefined;
}

interface FieldConfig {
  [key: string]: any;
}

interface CategoryOption {
  id: string;
  subcategories?: CategoryOption[];
}

const getEntityTypeRestrictions = (
  entityTypeKey: string,
  config: FieldConfig
): EntityTypeRestrictions => {
  const { wrapper, limitTo, ids } = keyMapping[entityTypeKey];
  const isLimited = config && config[wrapper] && config[wrapper][limitTo];
  const limitToIds = config && config[wrapper] && config[wrapper][ids];

  return { isLimited, limitToIds };
};

/**
 * Check if the given listing type is allowed according to the given listing field config.
 */
export const isFieldFor = (
  entityTypeKey: string,
  entityType: string | string[],
  fieldConfig: FieldConfig
): boolean => {
  const { isLimited, limitToIds } = getEntityTypeRestrictions(entityTypeKey, fieldConfig);

  if (Array.isArray(entityType)) {
    return !isLimited || (limitToIds?.some(cid => entityType.includes(cid)) ?? false);
  }
  return !isLimited || (limitToIds?.includes(entityType) ?? false);
};

export const isFieldForUserType = (userType: string | string[], fieldConfig: FieldConfig): boolean =>
  isFieldFor('userType', userType, fieldConfig);
export const isFieldForListingType = (listingType: string | string[], fieldConfig: FieldConfig): boolean =>
  isFieldFor('listingType', listingType, fieldConfig);
export const isFieldForCategory = (categories: string | string[], fieldConfig: FieldConfig): boolean =>
  isFieldFor('category', categories, fieldConfig);

/**
 * Returns the value of the attribute in extended data.
 */
export const getFieldValue = (data: Record<string, any> | null | undefined, key: string): any => {
  const value = data?.[key];
  return value != null ? value : null;
};

/**
 * Picks current values for listing categories based on provided public data and configuration.
 */
export const pickCategoryFields = (
  data: Record<string, any>,
  prefix: string,
  level: number,
  categoryLevelOptions: CategoryOption[] = []
): Record<string, any> => {
  const currentCategoryKey = `${prefix}${level}`;
  const currentCategoryValue = data[currentCategoryKey];
  const isCategoryLevelSet = typeof currentCategoryValue !== 'undefined';

  // Validate the value against category options
  const categoryOptionConfig = categoryLevelOptions.find(
    (category: CategoryOption) => category.id === currentCategoryValue
  );
  const isValidCategoryValue = !!categoryOptionConfig;
  const nextLevelOptions = categoryOptionConfig?.subcategories || [];

  // Return category level property if it's found from the data and the value is one of the valid options.
  // Go through all the nested levels.
  return isCategoryLevelSet && isValidCategoryValue
    ? {
        [currentCategoryKey]: currentCategoryValue,
        ...pickCategoryFields(data, prefix, ++level, nextLevelOptions),
      }
    : {};
};

interface EnumOption {
  option: string;
  label: string;
}

interface ShowConfig {
  label?: string;
  unselectedOptions?: boolean;
}

interface CustomFieldConfig {
  key?: string;
  enumOptions?: EnumOption[];
  schemaType?: string;
  scope?: string;
  showConfig?: ShowConfig;
}

interface CustomFieldProps {
  schemaType?: string;
  key?: string;
  heading?: string;
  options?: Array<{ key: string; label: string }>;
  selectedOptions?: any[];
  text?: string;
  videoUrl?: string;
  showUnselectedOptions?: boolean;
}

/**
 * Pick props for SectionMultiEnumMaybe and SectionTextMaybe display components.
 */
export const pickCustomFieldProps = (
  publicData: Record<string, any> | null,
  metadata: Record<string, any> | null,
  fieldConfigs: CustomFieldConfig[],
  entityTypeKey: string,
  shouldPickFn?: (config: CustomFieldConfig) => boolean
): CustomFieldProps[] => {
  return fieldConfigs?.reduce((pickedElements: CustomFieldProps[], config) => {
    const { key, enumOptions, schemaType, scope = 'public', showConfig } = config;
    const { label, unselectedOptions: showUnselectedOptions } = showConfig || {};
    const entityType = publicData && publicData[entityTypeKey];
    const isTargetEntityType = isFieldFor(entityTypeKey, entityType || '', config);

    const createFilterOptions = (options: EnumOption[]) =>
      options.map((o: EnumOption) => ({ key: `${o.option}`, label: o.label }));

    const shouldPick = shouldPickFn ? shouldPickFn(config) : true;

    const value =
      scope === 'public'
        ? getFieldValue(publicData, key!)
        : scope === 'metadata'
        ? getFieldValue(metadata, key!)
        : null;

    return isTargetEntityType && schemaType === SCHEMA_TYPE_MULTI_ENUM && shouldPick
      ? [
          ...pickedElements,
          {
            schemaType,
            key,
            heading: label,
            options: createFilterOptions(enumOptions || []),
            selectedOptions: value || [],
            showUnselectedOptions: showUnselectedOptions !== false,
          },
        ]
      : isTargetEntityType && !!value && config.schemaType === SCHEMA_TYPE_TEXT && shouldPick
      ? [
          ...pickedElements,
          {
            schemaType,
            key,
            heading: label,
            text: value,
          },
        ]
      : isTargetEntityType && schemaType === SCHEMA_TYPE_YOUTUBE && shouldPick
      ? [
          ...pickedElements,
          {
            schemaType,
            key,
            videoUrl: value,
            heading: label,
          },
        ]
      : pickedElements;
  }, []);
};

/**
 * Validates if the specified currency is compatible with the transaction process
 * and the payment processor being used.
 */
export const isValidCurrencyForTransactionProcess = (
  transactionProcessAlias: string,
  listingCurrency: string,
  paymentProcessor: string | null = null
): boolean | undefined => {
  // booking and purchase processes use Stripe actions.
  const isStripeRelatedProcess =
    isPurchaseProcessAlias(transactionProcessAlias) ||
    isBookingProcessAlias(transactionProcessAlias) ||
    isNegotiationProcessAlias(transactionProcessAlias);

  // Determine if the listing currency is supported by Stripe
  const isStripeSupportedCurrency = stripeSupportedCurrencies.includes(listingCurrency);

  if (paymentProcessor === 'stripe') {
    // If using Stripe, only return true if both process and currency are compatible with Stripe
    return isStripeRelatedProcess && isStripeSupportedCurrency;
  } else if (paymentProcessor === null) {
    // If payment processor is not specified, allow any non-stripe related process with valid subunits or Stripe-related processes with supported currency
    return (
      (isStripeRelatedProcess && isStripeSupportedCurrency) ||
      (!isStripeRelatedProcess && Object.keys(subUnitDivisors).includes(listingCurrency))
    );
  }
};
