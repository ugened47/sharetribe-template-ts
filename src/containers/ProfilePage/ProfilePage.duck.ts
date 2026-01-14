import { createSlice, createAsyncThunk, Dispatch } from '@reduxjs/toolkit';
import { addMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { fetchCurrentUser } from '../../ducks/user.duck';
import { types as sdkTypes, createImageVariantConfig } from '../../util/sdkLoader';
import { PROFILE_PAGE_PENDING_APPROVAL_VARIANT } from '../../util/urlHelpers';
import { denormalisedResponseEntities } from '../../util/data';
import { storableError } from '../../util/errors';
import { hasPermissionToViewData, isUserAuthorized } from '../../util/userHelpers';
import type { SharetribeSdk } from '@vansite/ts-sharetribe-flex-sdk';

// Configuration is the marketplace config object
interface Configuration {
  marketplaceName?: string;
  currency?: string;
  user?: {
    userFields?: unknown;
  };
  layout?: {
    listingImage?: {
      aspectWidth?: number;
      aspectHeight?: number;
      variantPrefix?: string;
    };
  };
  accessControl?: {
    marketplace?: {
      private?: boolean;
    };
  };
  [key: string]: unknown;
}

const { UUID } = sdkTypes;

// ================ Async Thunks ================ //

///////////////
// Show User //
///////////////

interface ShowUserPayload {
  userId: string;
  config: Configuration;
}

interface ShowUserResponse {
  data: {
    data: unknown;
  };
}

const showUserPayloadCreator = async (
  { userId, config }: ShowUserPayload,
  { dispatch, rejectWithValue, extra }: { dispatch: Dispatch; rejectWithValue: (value: unknown) => unknown; extra: SharetribeSdk | null }
): Promise<ShowUserResponse | unknown> => {

  const sdk = extra;
  if (!sdk) {
    return rejectWithValue(new Error('SDK not initialized'));
  }

  try {
    const response = await sdk.users.show({
      id: userId,
      include: ['profileImage'],
      'fields.image': ['variants.square-small', 'variants.square-small2x'],
    });

    const userFields = config?.user?.userFields;
    const sanitizeConfig = { userFields };
    dispatch(addMarketplaceEntities(response, sanitizeConfig));
    return response;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const showUserThunk = createAsyncThunk<
  ShowUserResponse | unknown,
  ShowUserPayload,
  { extra: SharetribeSdk | null }
>('ProfilePage/showUser', showUserPayloadCreator);

// Backward compatible wrapper for the thunk
export const showUser = (userId: string, config: Configuration) => (
  dispatch: any,
  getState: any,
  sdk: SharetribeSdk
) => {
  return dispatch(showUserThunk({ userId, config }));
};

/////////////////////////
// Query User Listings //
/////////////////////////

interface QueryUserListingsPayload {
  userId: string;
  config: Configuration;
  ownProfileOnly?: boolean;
}

interface QueryUserListingsResponse {
  listingRefs: Array<{ id: string; type: string }>;
  response: {
    data: {
      data: unknown[];
    };
  };
}

const queryUserListingsPayloadCreator = async (
  { userId, config, ownProfileOnly = false }: QueryUserListingsPayload,
  { dispatch, rejectWithValue, extra }: { dispatch: Dispatch; rejectWithValue: (value: unknown) => unknown; extra: SharetribeSdk | null }
): Promise<QueryUserListingsResponse | unknown> => {

  const sdk = extra;
  if (!sdk) {
    return rejectWithValue(new Error('SDK not initialized'));
  }

  const listingImageConfig = config.layout?.listingImage || {};
  const {
    aspectWidth = 1,
    aspectHeight = 1,
    variantPrefix = 'listing-card',
  } = listingImageConfig;
  const aspectRatio = aspectHeight / aspectWidth;

  const queryParams = {
    include: ['author', 'images'],
    'fields.image': [`variants.${variantPrefix}`, `variants.${variantPrefix}-2x`],
    ...createImageVariantConfig(`${variantPrefix}`, 400, aspectRatio),
    ...createImageVariantConfig(`${variantPrefix}-2x`, 800, aspectRatio),
  };

  try {
    const listingsPromise = ownProfileOnly
      ? sdk.ownListings.query({
          ...queryParams,
          states: ['published'],
        } as any)
      : sdk.listings.query({
          authorId: userId,
          ...queryParams,
        } as any);

    const response = await listingsPromise;

    // Pick only the id and type properties from the response listings
    const listings = response.data.data as any[];
    const listingRefs = listings
      .filter((l: any) => !l.attributes.deleted && l.attributes.state === 'published')
      .map(({ id, type }: { id: string; type: string }) => ({ id, type }));
    dispatch(addMarketplaceEntities(response));
    return { listingRefs, response };
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const queryUserListingsThunk = createAsyncThunk<
  QueryUserListingsResponse | unknown,
  QueryUserListingsPayload,
  { extra: SharetribeSdk | null }
>(
  'ProfilePage/queryUserListings',
  queryUserListingsPayloadCreator
);

// Backward compatible wrapper for the thunk
export const queryUserListings = (userId: string, config: Configuration, ownProfileOnly = false) => (
  dispatch: any,
  getState: any,
  sdk: SharetribeSdk
) => {
  return dispatch(queryUserListingsThunk({ userId, config, ownProfileOnly }));
};

//////////////////////////
// Query User's Reviews //
//////////////////////////

interface QueryUserReviewsPayload {
  userId: string;
}

const queryUserReviewsPayloadCreator = async (
  { userId }: QueryUserReviewsPayload,
  { rejectWithValue, extra }: { rejectWithValue: (value: unknown) => unknown; extra: SharetribeSdk | null }
): Promise<unknown[] | unknown> => {

  const sdk = extra;
  if (!sdk) {
    return rejectWithValue(new Error('SDK not initialized'));
  }

  try {
    const response = await sdk.reviews.query({
      subject_id: userId,
      state: 'public',
      include: ['author', 'author.profileImage'],
      'fields.image': ['variants.square-small', 'variants.square-small2x'],
    });

    const reviews = denormalisedResponseEntities(response as any);
    return reviews;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const queryUserReviewsThunk = createAsyncThunk<
  unknown[] | unknown,
  QueryUserReviewsPayload,
  { extra: SharetribeSdk | null }
>(
  'ProfilePage/queryUserReviews',
  queryUserReviewsPayloadCreator
);

// Backward compatible wrapper for the thunk
export const queryUserReviews = (userId: string) => (
  dispatch: any,
  getState: any,
  sdk: SharetribeSdk
) => {
  return dispatch(queryUserReviewsThunk({ userId }));
};

// ================ Slice ================ //

interface ProfilePageState {
  userId: string | null;
  userListingRefs: Array<{ id: string; type: string }>;
  userShowError: unknown | null;
  queryListingsError: unknown | null;
  reviews: unknown[];
  queryReviewsError: unknown | null;
}

const initialState: ProfilePageState = {
  userId: null,
  userListingRefs: [],
  userShowError: null,
  queryListingsError: null,
  reviews: [],
  queryReviewsError: null,
};

const profilePageSlice = createSlice({
  name: 'ProfilePage',
  initialState,
  reducers: {
    setInitialState: () => initialState,
    setUserId: (state, action) => {
      state.userId = action.payload;
    },
  },
  extraReducers: builder => {
    builder
      // showUser cases
      .addCase(showUserThunk.pending, (state, action) => {
        state.userShowError = null;
        state.userId = action.meta.arg.userId;
      })
      .addCase(showUserThunk.fulfilled, state => {
        // No state changes needed on success
      })
      .addCase(showUserThunk.rejected, (state, action) => {
        state.userShowError = storableError(action.payload);
      })
      // queryUserListings cases
      .addCase(queryUserListingsThunk.pending, (state, action) => {
        const userId = action.meta.arg.userId;
        // Empty listings only when user id changes
        state.userListingRefs = userId === state.userId ? state.userListingRefs : [];
        state.queryListingsError = null;
      })
      .addCase(queryUserListingsThunk.fulfilled, (state, action) => {
        state.userListingRefs = (action.payload as QueryUserListingsResponse).listingRefs;
      })
      .addCase(queryUserListingsThunk.rejected, (state, action) => {
        state.userListingRefs = [];
        state.queryListingsError = storableError(action.payload);
      })
      // queryUserReviews cases
      .addCase(queryUserReviewsThunk.pending, state => {
        state.queryReviewsError = null;
      })
      .addCase(queryUserReviewsThunk.fulfilled, (state, action) => {
        state.reviews = (action.payload as unknown[]);
      })
      .addCase(queryUserReviewsThunk.rejected, (state, action) => {
        state.reviews = [];
        state.queryReviewsError = action.payload;
      });
  },
});

export const { setInitialState, setUserId } = profilePageSlice.actions;
export default profilePageSlice.reducer;

// ================ Load data ================ //

interface LoadDataParams {
  id: string;
  variant?: string;
}

interface LoadDataSearch {
  [key: string]: string;
}

const isCurrentUser = (userId: string | null, cu: any) => userId === cu?.id?.uuid;

export const loadData = (params: LoadDataParams, search: LoadDataSearch, config: Configuration) => (dispatch: any, getState: () => any, sdk: any) => {
  const userId = new UUID(params.id);
  const userIdString = userId.uuid; // Extract the string UUID
  const isPreviewForCurrentUser = params.variant === PROFILE_PAGE_PENDING_APPROVAL_VARIANT;
  const currentUser = getState()?.user?.currentUser;
  const fetchCurrentUserOptions = {
    updateHasListings: false,
    updateNotifications: false,
  };

  // Clear state so that previously loaded data is not visible
  // in case this page load fails.
  dispatch(setInitialState());

  if (isPreviewForCurrentUser) {
    return dispatch(fetchCurrentUser(fetchCurrentUserOptions)).then(() => {
      if (isCurrentUser(userIdString, currentUser) && isUserAuthorized(currentUser)) {
        // Scenario: 'active' user somehow tries to open a link for "variant" profile
        return Promise.all([
          dispatch(showUser(userIdString, config)),
          dispatch(queryUserListings(userIdString, config)),
          dispatch(queryUserReviews(userIdString)),
        ]);
      } else if (isCurrentUser(userIdString, currentUser)) {
        // Handle a scenario, where user (in pending-approval state)
        // tries to see their own profile page.
        // => just set userId to state
        return dispatch(setUserId(userIdString));
      } else {
        return Promise.resolve({});
      }
    });
  }

  // Fetch data for plain profile page.
  // Note 1: returns 404s if user is not 'active'.
  // Note 2: In private marketplace mode, this page won't fetch data if the user is unauthorized
  const isAuthorized = currentUser && isUserAuthorized(currentUser);
  const isPrivateMarketplace = config.accessControl?.marketplace?.private === true;
  const hasNoViewingRights = currentUser && !hasPermissionToViewData(currentUser);
  const canFetchData = !isPrivateMarketplace || (isPrivateMarketplace && isAuthorized);
  // On a private marketplace, show active (approved) current user's own page
  // even if they don't have viewing rights
  const canFetchOwnProfileOnly =
    isPrivateMarketplace &&
    isAuthorized &&
    hasNoViewingRights &&
    isCurrentUser(userIdString, currentUser);

  if (!canFetchData) {
    return Promise.resolve();
  } else if (canFetchOwnProfileOnly) {
    return Promise.all([
      dispatch(fetchCurrentUser(fetchCurrentUserOptions)),
      dispatch(queryUserListings(userIdString, config, canFetchOwnProfileOnly)),
      dispatch(setUserId(userIdString)),
    ]);
  }

  return Promise.all([
    dispatch(fetchCurrentUser(fetchCurrentUserOptions)),
    dispatch(showUser(userIdString, config)),
    dispatch(queryUserListings(userIdString, config)),
    dispatch(queryUserReviews(userIdString)),
  ]);
};
