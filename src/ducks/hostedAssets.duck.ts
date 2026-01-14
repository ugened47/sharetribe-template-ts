import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { denormalizeAssetData } from '../util/data';
import * as log from '../util/log';
import { storableError } from '../util/errors';

// ================ Types ================ //

interface HostedAssetsState {
  appAssets: Record<string, { path: string; data: any }>;
  pageAssetsData: Record<string, { path: string; data: any }> | null;
  currentPageAssets: string[];
  version: string | null;
  inProgress: boolean;
  error: any;
  googleAnalyticsId?: string | null;
}

interface FetchAppAssetsParams {
  assets: Record<string, string>;
  version?: string;
}

interface FetchPageAssetsParams {
  assets: Record<string, string>;
  hasFallback: boolean;
}

interface AssetEntry {
  name: string;
  path: string;
}

interface JSONAsset {
  type: string;
  attributes: {
    assetPath: string;
    data: any;
  };
}

interface AssetResponse {
  data: {
    data: JSONAsset[];
    included?: any[];
    meta?: {
      version: string;
    };
  };
}

// ================ Helper Functions ================ //

const pickHostedConfigPaths = (assetEntries: [string, string][], excludeAssetNames: string[]): string[] => {
  // E.g. allPaths = ['any/foo.json', 'any/bar.json']
  return assetEntries.reduce((pickedPaths: string[], [name, path]) => {
    if (excludeAssetNames.includes(name)) {
      return pickedPaths;
    }
    return [...pickedPaths, path];
  }, []);
};

const getFirstAssetData = (response: AssetResponse | undefined): any =>
  response?.data?.data?.[0]?.attributes?.data;

const getMultiAssetData = (response: AssetResponse | undefined): JSONAsset[] | undefined =>
  response?.data?.data;

const getMultiAssetIncluded = (response: AssetResponse | undefined): any[] | undefined =>
  response?.data?.included;

const findJSONAsset = (assets: JSONAsset[] | undefined, absolutePath: string): JSONAsset | undefined =>
  assets?.find(a => a.type === 'jsonAsset' && a.attributes.assetPath === absolutePath);

const getAbsolutePath = (path: string): string =>
  path.charAt(0) !== '/' ? `/${path}` : path;

const getGoogleAnalyticsId = (
  configAssets: AssetResponse | undefined,
  path: string | undefined
): string | null => {
  if (!configAssets || !path) {
    return null;
  }
  const configAssetsData = getMultiAssetData(configAssets);
  const jsonAsset = findJSONAsset(configAssetsData, getAbsolutePath(path));
  const { enabled, measurementId } = jsonAsset?.attributes?.data?.googleAnalytics || {};
  return enabled ? measurementId : null;
};

// ================ Async Thunks ================ //

const fetchAppAssetsPayloadCreator = (
  arg: FetchAppAssetsParams,
  thunkAPI: any
) => {
  const { assets, version } = arg;
  const { getState, extra: sdk, rejectWithValue } = thunkAPI;

  // App-wide assets include 2 content assets: translations for microcopy and footer
  const translationsPath = assets.translations;
  const footerPath = assets.footer;

  // The rest of the assets are considered as configurations
  const assetEntries = Object.entries(assets) as [string, string][];
  const nonConfigAssets = ['translations', 'footer'];
  const configPaths = pickHostedConfigPaths(assetEntries, nonConfigAssets);

  // If version is given fetch assets by the version,
  // otherwise default to "latest" alias
  const fetchAssets = (paths: string[]) =>
    version
      ? sdk.assetsByVersion({ paths, version })
      : sdk.assetsByAlias({ paths, alias: 'latest' });

  const separateAssetFetches = [
    // This is a big file, better fetch it alone.
    // Then browser cache also comes into play.
    fetchAssets([translationsPath]),
    // Not a config, and potentially a big file.
    // It can benefit of browser cache when being a separate fetch.
    fetchAssets([footerPath]),
    // App configs
    fetchAssets(configPaths),
  ];

  return Promise.all(separateAssetFetches)
    .then(([translationAsset, footerAsset, configAssets]) => {
      const getVersionHash = (response: AssetResponse | undefined) =>
        response?.data?.meta?.version;
      const versionInTranslationsCall = getVersionHash(translationAsset);
      const versionInFooterCall = getVersionHash(footerAsset);
      const versionInConfigsCall = getVersionHash(configAssets);
      const hasSameVersions =
        versionInTranslationsCall === versionInFooterCall &&
        versionInFooterCall === versionInConfigsCall;

      // NOTE: making separate calls means that there might be version mismatch
      // when using 'latest' alias.
      // Since we only fetch translations and footer as a separate calls from configs,
      // there should not be major problems with this approach.
      // TODO: potentially show an error page or reload if version mismatch is detected.
      if (!version && !hasSameVersions) {
        console.warn("Asset versions between calls don't match.");
      }

      const googleAnalyticsId = getGoogleAnalyticsId(configAssets, assets.analytics);

      // Returned value looks like this for a single asset with name: "translations":
      // {
      //    translations: {
      //      path: 'content/translations.json', // an example path in Asset Delivery API
      //      data, // translation key & value pairs
      //    },
      // }
      const collectedAssets = assetEntries.reduce(
        (collectedAssets: Record<string, { path: string; data: any }>, assetEntry) => {
          const [name, path] = assetEntry;

          if (nonConfigAssets.includes(name)) {
            // There are distinct calls for these assets
            const assetResponse = name === 'translations' ? translationAsset : footerAsset;
            return { ...collectedAssets, [name]: { path, data: getFirstAssetData(assetResponse) } };
          }

          // Other asset path are assumed to be config assets
          const fetchedConfigAssets = getMultiAssetData(configAssets);
          const jsonAsset = findJSONAsset(fetchedConfigAssets, getAbsolutePath(path));

          // branding.json config asset can contain image references,
          // which should be denormalized from "included" section of the response
          const data = denormalizeAssetData({
            data: jsonAsset?.attributes?.data,
            included: getMultiAssetIncluded(configAssets),
          });
          return { ...collectedAssets, [name]: { path, data } };
        },
        {}
      );

      return {
        assets: collectedAssets,
        version: versionInTranslationsCall,
        googleAnalyticsId,
      };
    })
    .catch((e: any) => {
      log.error(e, 'app-asset-fetch-failed', { assets, version });
      return rejectWithValue(storableError(e));
    });
};

export const fetchAppAssetsThunk = createAsyncThunk(
  'hostedAssets/fetchAppAssets',
  fetchAppAssetsPayloadCreator
);

// Wrapper functions to maintain the same API as the original thunks without Redux Toolkit.
export const fetchAppAssets = (assets: Record<string, string>, version?: string) => (dispatch: any) => {
  return dispatch(fetchAppAssetsThunk({ assets, version }))
    .unwrap()
    .then((result?: { assets: Record<string, { path: string; data: any }>; version?: string }) =>
      result?.assets || {}
    );
};

const fetchPageAssetsPayloadCreator = (arg: FetchPageAssetsParams, thunkAPI: any) => {
  const { assets, hasFallback } = arg;
  const { getState, extra: sdk, rejectWithValue } = thunkAPI;

  const version = getState()?.hostedAssets?.version;
  if (typeof version === 'undefined') {
    throw new Error(
      'App-wide assets were not fetched first. Asset version missing from Redux store.'
    );
  }

  // If version is given fetch assets by the version,
  // otherwise default to "latest" alias
  const fetchAssets = version
    ? (assetPath: string) => sdk.assetByVersion({ path: assetPath, version })
    : (assetPath: string) => sdk.assetByAlias({ path: assetPath, alias: 'latest' });

  const assetEntries = Object.entries(assets) as [string, string][];
  const sdkAssets = assetEntries.map(([key, assetPath]) => fetchAssets(assetPath));

  return Promise.all(sdkAssets)
    .then((responses: AssetResponse[]) => {
      const hostedAssetsState = getState()?.hostedAssets;
      // These are fixed page assets that the app expects to be there. Keep fixed assets always in store.
      const { termsOfService, privacyPolicy, landingPage, ...rest } =
        hostedAssetsState?.pageAssetsData || {};
      const fixedPageAssets = { termsOfService, privacyPolicy, landingPage };
      // Avoid race condition, which might happen if automatic redirections try to fetch different assets
      // This could happen, when logged-in user clicks some signup link (AuthenticationPage fetches terms&privacy, LandingPage fetches its asset)
      const currentPageAssets = hostedAssetsState?.currentPageAssets || [];
      const pickLatestPageAssetData = currentPageAssets.reduce(
        (collected: Record<string, { path: string; data: any }>, pa: string) => {
          const cmsPageData = rest[pa];
          return cmsPageData ? { ...collected, [pa]: cmsPageData } : collected;
        },
        {}
      );
      // Returned value looks like this for a single asset with name: "about-page":
      // {
      //    "about-page": {
      //      path: 'content/about-page.json', // an example path in Asset Delivery API
      //      data, // translation key & value pairs
      //    },
      //    // etc.
      // }
      // Note: we'll pick fixed page assets and the current page asset always.
      const pageAssets = assetEntries.reduce(
        (
          collectedAssets: Record<string, { path: string; data: any }>,
          assetEntry: [string, string],
          i: number
        ) => {
          const [name, path] = assetEntry;
          const assetData = denormalizeAssetData(responses[i].data);
          return { ...collectedAssets, [name]: { path, data: assetData } };
        },
        { ...fixedPageAssets, ...pickLatestPageAssetData }
      );

      return pageAssets;
    })
    .catch((e: any) => {
      // If there's a fallback UI, something went wrong when fetching the "known asset" like landing-page.json.
      // If there's no fallback UI created, we assume that the page URL was mistyped for 404 errors.
      if (hasFallback || (!hasFallback && e.status === 404)) {
        log.error(e, 'page-asset-fetch-failed', { assets, version });
      }
      return rejectWithValue(storableError(e));
    });
};

export const fetchPageAssetsThunk = createAsyncThunk(
  'hostedAssets/fetchPageAssets',
  fetchPageAssetsPayloadCreator
);

// Wrapper functions to maintain the same API as the original thunks without Redux Toolkit.
export const fetchPageAssets = (assets: Record<string, string>, hasFallback: boolean) => (dispatch: any) => {
  return dispatch(fetchPageAssetsThunk({ assets, hasFallback })).unwrap();
};

// ================ Slice ================ //

const initialState: HostedAssetsState = {
  // List of app-wide assets that should be fetched and their path in Asset API.
  // appAssets: { assetName: 'path/to/asset.json' }
  appAssets: {},
  pageAssetsData: null,
  currentPageAssets: [],
  // Current version of the saved asset.
  // Typically, the version that is returned by the "latest" alias.
  version: null,
  inProgress: false,
  error: null,
};

const hostedAssetsSlice = createSlice({
  name: 'hostedAssets',
  initialState,
  reducers: {
    setCurrentPageAssets: (state, action: { payload: string[] }) => {
      state.currentPageAssets = action.payload;
    },
  },
  extraReducers: builder => {
    builder
      // fetchAppAssets cases
      .addCase(fetchAppAssetsThunk.pending, state => {
        state.inProgress = true;
        state.error = null;
      })
      .addCase(fetchAppAssetsThunk.fulfilled, (state, action) => {
        state.appAssets = action.payload.assets;
        state.version = state.version || action.payload.version;
        state.googleAnalyticsId = action.payload.googleAnalyticsId;
        state.inProgress = false;
      })
      .addCase(fetchAppAssetsThunk.rejected, (state, action) => {
        state.inProgress = false;
        state.error = action.payload;
      })
      // fetchPageAssets cases
      .addCase(fetchPageAssetsThunk.pending, (state, action) => {
        state.currentPageAssets = action.meta.arg.assets ? Object.keys(action.meta.arg.assets) : [];
        state.inProgress = true;
        state.error = null;
      })
      .addCase(fetchPageAssetsThunk.fulfilled, (state, action) => {
        state.pageAssetsData = action.payload;
        state.inProgress = false;
      })
      .addCase(fetchPageAssetsThunk.rejected, (state, action) => {
        state.inProgress = false;
        state.error = action.payload;
      });
  },
});

export const { setCurrentPageAssets } = hostedAssetsSlice.actions;
export default hostedAssetsSlice.reducer;

export type {
  HostedAssetsState,
  FetchAppAssetsParams,
  FetchPageAssetsParams,
  AssetEntry,
  JSONAsset,
  AssetResponse,
};
