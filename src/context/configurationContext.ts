import { createContext, useContext } from 'react';

interface LocalizationConfig {
  locale: string;
  firstDayOfWeek: number;
}

interface AppCdnAssets {
  translations: string;
  footer: string;
  topbar: string;
  branding: string;
  layout: string;
  localization: string;
  accessControl: string;
  userTypes: string;
  userFields: string;
  categories: string;
  listingTypes: string;
  listingFields: string;
  search: string;
  transactionSize: string;
  analytics: string;
  googleSearchConsole: string;
  maps: string;
}

interface AccessControlConfig {
  marketplace?: {
    private?: boolean;
  };
}

export interface MarketplaceConfig {
  marketplaceRootURL?: string;
  currency: string;
  listingMinimumPriceSubUnits: number;
  marketplaceName: string;
  stripe?: any;
  listing?: any;
  user?: any;
  search?: any;
  maps?: any;
  branding?: any;
  layout?: any;
  analytics?: any;
  facebookAppId?: string | null;
  localization: LocalizationConfig;
  appCdnAssets: AppCdnAssets;
  siteFacebookPage?: string | null;
  siteInstagramPage?: string | null;
  siteTwitterHandle?: string | null;
  googleSearchConsole?: {
    googleSiteVerification?: string | null;
  };
  address?: {
    addressCountry?: string | null;
    addressRegion?: string | null;
    postalCode?: string | null;
    streetAddress?: string | null;
  };
  accessControl?: AccessControlConfig;
  categoryConfiguration?: any;
}

export const ConfigurationContext = createContext<MarketplaceConfig | undefined>(undefined);

export const ConfigurationProvider = ConfigurationContext.Provider;

export const useConfiguration = (): MarketplaceConfig => {
  const context = useContext(ConfigurationContext);
  if (!context) {
    throw new Error('useConfiguration must be used within a ConfigurationProvider');
  }
  return context;
};
