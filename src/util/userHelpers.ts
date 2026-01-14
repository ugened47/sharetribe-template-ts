import { EXTENDED_DATA_SCHEMA_TYPES } from './types';
import { getFieldValue } from './fieldHelpers';

type Scope = 'public' | 'private' | 'protected' | 'meta';

// Type guard to check if a string is a valid schema type
const isValidSchemaType = (schemaType: string): schemaType is typeof EXTENDED_DATA_SCHEMA_TYPES[number] => {
  return EXTENDED_DATA_SCHEMA_TYPES.includes(schemaType as typeof EXTENDED_DATA_SCHEMA_TYPES[number]);
};

interface EffectivePermissionSet {
  id?: string;
  attributes?: {
    postListings?: string;
    initiateTransactions?: string;
    read?: string;
  };
}

interface Profile {
  publicData?: {
    userType?: string;
  };
}

interface Attributes {
  state?: string;
  profile?: Profile;
}

interface UserFieldConfig {
  key?: string;
  userTypeConfig?: {
    limitToUserTypeIds?: boolean;
    userTypeIds?: string[];
  };
  scope?: Scope;
  schemaType?: string;
  saveConfig?: {
    displayInSignUp?: boolean;
  };
}

interface UserTypeConfig {
  userType: string;
  accountLinksVisibility?: {
    postListings?: boolean;
    paymentMethods?: boolean;
    payoutDetails?: boolean;
  };
  roles?: {
    customer?: boolean;
    provider?: boolean;
  };
}

interface User {
  id?: string | { uuid: string };
  attributes?: Attributes;
  effectivePermissionSet?: EffectivePermissionSet;
}

interface MarketplaceConfig {
  user?: {
    userTypes?: UserTypeConfig[];
  };
  topbar?: {
    postListingsLink?: {
      showToUnauthenticatedUsers?: boolean;
    };
  };
}

interface Intl {
  formatMessage: (message: { id: string }) => string;
}

/**
 * Get the namespaced attribute key based on the specified extended data scope and attribute key
 */
export const addScopePrefix = (scope: Scope, key: string): string => {
  const scopeFnMap: Record<string, (k: string) => string> = {
    private: k => `priv_${k}`,
    protected: k => `prot_${k}`,
    public: k => `pub_${k}`,
    meta: k => `meta_${k}`,
  };

  const validKey = key.replace(/\s/g, '_');
  const keyScoper = scopeFnMap[scope];

  return keyScoper ? keyScoper(validKey) : validKey;
};

/**
 * Pick extended data fields from given form data.
 * Picking is based on extended data configuration for the user and target scope and user type.
 *
 * This expects submit data to be namespaced (e.g. 'pub_') and it returns the field without that namespace.
 * This function is used when form submit values are restructured for the actual API endpoint.
 *
 * Note: This returns null for those fields that are managed by configuration, but don't match target user type.
 *       These might exists if user swaps between user types before saving the user.
 */
export const pickUserFieldsData = (
  data: Record<string, unknown>,
  targetScope: string,
  targetUserType: string,
  userFieldConfigs: UserFieldConfig[]
): Record<string, unknown> => {
  return userFieldConfigs.reduce((fields: Record<string, unknown>, field) => {
    const { key, userTypeConfig, scope = 'public', schemaType } = field || {};
    const namespacedKey = addScopePrefix(scope!, key!);

    const isKnownSchemaType = schemaType ? isValidSchemaType(schemaType) : false;
    const isTargetScope = scope === targetScope;
    const isTargetUserType =
      !userTypeConfig?.limitToUserTypeIds || userTypeConfig?.userTypeIds?.includes(targetUserType);

    if (isKnownSchemaType && isTargetScope && isTargetUserType) {
      const fieldValue = getFieldValue(data, namespacedKey);
      return { ...fields, [key!]: fieldValue };
    } else if (isKnownSchemaType && isTargetScope && !isTargetUserType) {
      // Note: this clears extra custom fields
      // These might exists if user swaps between user types before saving the user.
      return { ...fields, [key!]: null };
    }
    return fields;
  }, {});
};

/**
 * Pick extended data fields from given extended data of the user entity.
 * Picking is based on extended data configuration for the user and target scope and user type.
 *
 * This returns namespaced (e.g. 'pub_') initial values for the form.
 */
export const initialValuesForUserFields = (
  data: Record<string, unknown>,
  targetScope: string,
  targetUserType: string,
  userFieldConfigs: UserFieldConfig[]
): Record<string, unknown> => {
  return userFieldConfigs.reduce((fields: Record<string, unknown>, field) => {
    const { key, userTypeConfig, scope = 'public', schemaType } = field || {};
    const namespacedKey = addScopePrefix(scope!, key!);

    const isKnownSchemaType = schemaType ? isValidSchemaType(schemaType) : false;
    const isTargetScope = scope === targetScope;
    const isTargetUserType =
      !userTypeConfig?.limitToUserTypeIds || userTypeConfig?.userTypeIds?.includes(targetUserType);

    if (isKnownSchemaType && isTargetScope && isTargetUserType) {
      const fieldValue = getFieldValue(data, key!);
      return { ...fields, [namespacedKey]: fieldValue };
    }
    return fields;
  }, {});
};

/**
 * Returns props for custom user fields
 */
export const getPropsForCustomUserFieldInputs = (
  userFieldsConfig: UserFieldConfig[],
  intl: Intl,
  userType: string | null = null,
  isSignup: boolean = true
): Array<{
  key: string;
  name: string;
  fieldConfig: UserFieldConfig;
  defaultRequiredMessage: string;
}> => {
  return (
    userFieldsConfig?.reduce((pickedFields: Array<{
      key: string;
      name: string;
      fieldConfig: UserFieldConfig;
      defaultRequiredMessage: string;
    }>, fieldConfig) => {
      const { key, userTypeConfig, schemaType, scope, saveConfig = {} } = fieldConfig || {};
      const namespacedKey = addScopePrefix(scope!, key!);
      const showField = isSignup ? saveConfig.displayInSignUp : true;

      const isKnownSchemaType = schemaType ? isValidSchemaType(schemaType) : false;
      const isTargetUserType =
        !userTypeConfig?.limitToUserTypeIds || (userType && userTypeConfig?.userTypeIds?.includes(userType));
      const isUserScope = scope ? ['public', 'private', 'protected'].includes(scope) : false;

      return isKnownSchemaType && isTargetUserType && isUserScope && showField
        ? [
            ...pickedFields,
            {
              key: namespacedKey,
              name: namespacedKey,
              fieldConfig: fieldConfig,
              defaultRequiredMessage: intl.formatMessage({
                id: 'CustomExtendedDataField.required',
              }),
            },
          ]
        : pickedFields;
    }, []) || []
  );
};

/**
 * Check if currentUser has permission to post listings.
 * Defined in currentUser's effectivePermissionSet relationship.
 */
export const hasPermissionToPostListings = (currentUser: User): boolean => {
  if (currentUser?.id && !currentUser?.effectivePermissionSet?.id) {
    console.warn(
      '"effectivePermissionSet" relationship is not defined or included to the fetched currentUser entity.'
    );
  }
  return currentUser?.effectivePermissionSet?.attributes?.postListings === 'permission/allow';
};

/**
 * Check if currentUser has permission to initiate transactions.
 */
export const hasPermissionToInitiateTransactions = (currentUser: User | null | undefined): boolean => {
  if (currentUser?.id && !currentUser?.effectivePermissionSet?.id) {
    console.warn(
      '"effectivePermissionSet" relationship is not defined or included to the fetched currentUser entity.'
    );
  }
  return (
    currentUser?.effectivePermissionSet?.attributes?.initiateTransactions === 'permission/allow'
  );
};

/**
 * Check if currentUser has permission to view listing and user data on a private marketplace.
 */
export const hasPermissionToViewData = (currentUser: User): boolean => {
  if (currentUser?.id && !currentUser?.effectivePermissionSet?.id) {
    console.warn(
      '"effectivePermissionSet" relationship is not defined or included to the fetched currentUser entity.'
    );
  }
  return currentUser?.effectivePermissionSet?.attributes?.read === 'permission/allow';
};

/**
 * Check if currentUser has been approved to gain access.
 * I.e. they are not in 'pending-approval' or 'banned' state.
 */
export const isUserAuthorized = (currentUser: User | null | undefined): boolean =>
  currentUser?.attributes?.state === 'active';

/**
 * Get the user type configuration for the current user's user type
 */
const getCurrentUserTypeConfig = (
  config: MarketplaceConfig,
  currentUser: User
): UserTypeConfig | undefined => {
  const { userTypes = [] } = config.user || {};
  return userTypes.find(
    ut => ut.userType === currentUser?.attributes?.profile?.publicData?.userType
  );
};

/**
 * Check if the links for creating a new listing should be shown to the
 * user currently browsing the marketplace.
 */
export const showCreateListingLinkForUser = (
  config: MarketplaceConfig,
  currentUser: User | null
): boolean => {
  const { topbar } = config;
  const currentUserTypeConfig = getCurrentUserTypeConfig(config, currentUser || {});

  const { accountLinksVisibility } = currentUserTypeConfig || {};

  return currentUser && accountLinksVisibility
    ? accountLinksVisibility.postListings ?? false
    : currentUser
    ? true
    : topbar?.postListingsLink
    ? topbar.postListingsLink.showToUnauthenticatedUsers ?? true
    : true;
};

/**
 * Check if payout details tab and payout methods tab should be shown for the user
 */
export const showPaymentDetailsForUser = (
  config: MarketplaceConfig,
  currentUser: User | null
): { showPayoutDetails: boolean; showPaymentMethods: boolean } => {
  const currentUserTypeConfig = getCurrentUserTypeConfig(config, currentUser || {});
  const { paymentMethods = true, payoutDetails = true } =
    currentUserTypeConfig?.accountLinksVisibility || {};

  return currentUser
    ? {
        showPayoutDetails: payoutDetails,
        showPaymentMethods: paymentMethods,
      }
    : {
        showPayoutDetails: false,
        showPaymentMethods: false,
      };
};

/**
 * Check the roles defined for the current user
 */
export const getCurrentUserTypeRoles = (
  config: MarketplaceConfig,
  currentUser: User | null
): { customer: boolean; provider: boolean } => {
  const currentUserTypeConfig = getCurrentUserTypeConfig(config, currentUser || {});
  const roles = currentUserTypeConfig?.roles;
  return {
    customer: roles?.customer ?? true,
    provider: roles?.provider ?? true,
  };
};
