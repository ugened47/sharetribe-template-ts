import { createSlice, createAsyncThunk, Dispatch, AnyAction, ThunkDispatch } from '@reduxjs/toolkit';
import { UUID } from '@vansite/ts-sharetribe-flex-sdk';
import { updatedEntities, denormalisedEntities } from '../../util/data';
import { storableError } from '../../util/errors';
import { createImageVariantConfig } from '../../util/sdkLoader';
import { parse } from '../../util/urlHelpers';

import { fetchCurrentUser } from '../../ducks/user.duck';

// Pagination page size might need to be dynamic on responsive page layouts
// Current design has max 3 columns 42 is divisible by 2 and 3
// So, there's enough cards to fill all columns on full pagination pages
const RESULT_PAGE_SIZE = 42;

// ================ Selectors ================ //

/**
 * Get the denormalised own listing entities with the given IDs
 *
 * @param {Object} state the full Redux store
 * @param {Array<UUID>} listingIds listing IDs to select from the store
 */
export const getOwnListingsById = (state: any, listingIds: UUID[]) => {
  const { ownEntities } = state.ManageListingsPage;
  const resources = listingIds.map(id => ({
    id: id as any,
    type: 'ownListing' as const,
  }));
  const throwIfNotFound = false;
  return denormalisedEntities(ownEntities, resources as any, throwIfNotFound);
};

// ================ Async Thunks ================ //

////////////////////////
// Query Own Listings //
////////////////////////
interface QueryOwnListingsParams {
  perPage?: number;
  page?: number;
  include?: string[];
  'fields.image'?: string[];
  'limit.images'?: number;
  [key: string]: any;
}

const queryOwnListingsPayloadCreator = async (
  queryParams: QueryOwnListingsParams,
  { extra, dispatch, rejectWithValue }: { extra: any; dispatch: Dispatch; rejectWithValue: any }
): Promise<any> => {
  const sdk = extra;
  const { perPage, ...rest } = queryParams;
  const params = { ...rest, perPage };

  try {
    const response = await sdk.ownListings.query(params);
    dispatch(addOwnEntities(response));
    return response;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const queryOwnListingsThunk = createAsyncThunk<any, QueryOwnListingsParams, { extra: any; dispatch: Dispatch }>(
  'app/ManageListingsPage/queryOwnListings',
  queryOwnListingsPayloadCreator
);
// Backward compatible wrapper for the thunk
export const queryOwnListings = (queryParams: QueryOwnListingsParams) => (
  dispatch: ThunkDispatch<any, any, AnyAction>,
  getState: any,
  sdk: any
): Promise<any> => {
  const result = dispatch(queryOwnListingsThunk(queryParams));
  return (result as any).unwrap();
};

///////////////////
// Close Listing //
///////////////////
const closeListingPayloadCreator = async (
  listingId: UUID,
  { extra, rejectWithValue }: { extra: any; rejectWithValue: any }
): Promise<any> => {
  const sdk = extra;
  try {
    const response = await sdk.ownListings.close({ id: listingId }, { expand: true });
    return response;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const closeListingThunk = createAsyncThunk<any, UUID, { extra: any }>(
  'app/ManageListingsPage/closeListing',
  closeListingPayloadCreator
);
// Backward compatible wrapper for the thunk
export const closeListing = (listingId: UUID) => (
  dispatch: ThunkDispatch<any, any, AnyAction>,
  getState: any,
  sdk: any
): Promise<any> => {
  const result = dispatch(closeListingThunk(listingId));
  return (result as any).unwrap();
};

//////////////////
// Open Listing //
//////////////////
const openListingPayloadCreator = async (
  listingId: UUID,
  { extra, rejectWithValue }: { extra: any; rejectWithValue: any }
): Promise<any> => {
  const sdk = extra;
  try {
    const response = await sdk.ownListings.open({ id: listingId }, { expand: true });
    return response;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const openListingThunk = createAsyncThunk<any, UUID, { extra: any }>(
  'app/ManageListingsPage/openListing',
  openListingPayloadCreator
);
// Backward compatible wrapper for the thunk
export const openListing = (listingId: UUID) => (
  dispatch: ThunkDispatch<any, any, AnyAction>,
  getState: any,
  sdk: any
): Promise<any> => {
  const result = dispatch(openListingThunk(listingId));
  return (result as any).unwrap();
};

///////////////////
// Discard Draft //
///////////////////

const delay = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

const discardDraftPayloadCreator = async (
  listingId: UUID,
  thunkAPI: { getState: any; extra: any; dispatch: Dispatch; rejectWithValue: any }
): Promise<any> => {
  const { getState, extra, dispatch, rejectWithValue } = thunkAPI;
  const sdk = extra;
  const { queryParams } = getState().ManageListingsPage;

  try {
    await sdk.ownListings.discardDraft({ id: listingId }, { expand: true });
    // Return the listing update with a delay, so that the user
    // notices which listing gets removed
    await delay(300);
    const listingResponse = await sdk.ownListings.query(queryParams);
    dispatch(addOwnEntities(listingResponse));
    return listingResponse;
  } catch (e) {
    return rejectWithValue(storableError(e));
  }
};

export const discardDraftThunk = createAsyncThunk<any, UUID, { getState: any; extra: any; dispatch: Dispatch }>(
  'app/ManageListingsPage/discardDraft',
  discardDraftPayloadCreator
);
// Backward compatible wrapper for the thunk
export const discardDraft = (listingId: UUID) => (
  dispatch: ThunkDispatch<any, any, AnyAction>,
  getState: any,
  sdk: any
) => {
  const result = dispatch(discardDraftThunk(listingId));
  return (result as any).unwrap();
};

// ================ Slice ================ //

const resultIds = (data: any) => data.data.map((l: any) => l.id);

const updateListingAttributes = (state: any, listingEntity: any) => {
  const oldListing = state.ownEntities.ownListing[listingEntity.id.uuid];
  const updatedListing = { ...oldListing, attributes: listingEntity.attributes };
  const ownListingEntities = {
    ...state.ownEntities.ownListing,
    [listingEntity.id.uuid]: updatedListing,
  };
  return {
    ...state,
    ownEntities: { ...state.ownEntities, ownListing: ownListingEntities },
  };
};

interface ManageListingsPageState {
  pagination: any;
  queryParams: any;
  queryInProgress: boolean;
  queryListingsError: any;
  currentPageResultIds: UUID[];
  ownEntities: any;
  openingListing: UUID | null;
  openingListingError: any;
  closingListing: UUID | null;
  closingListingError: any;
  discardingDraft: UUID | null;
  discardingDraftError: any;
}

const manageListingsPageSlice = createSlice({
  name: 'ManageListingsPage',
  initialState: {
    pagination: null,
    queryParams: null,
    queryInProgress: false,
    queryListingsError: null,
    currentPageResultIds: [],
    ownEntities: {},
    openingListing: null,
    openingListingError: null,
    closingListing: null,
    closingListingError: null,
    discardingDraft: null,
    discardingDraftError: null,
  } as ManageListingsPageState,
  reducers: {
    clearOpenListingError: state => {
      state.openingListing = null;
      state.openingListingError = null;
    },
    addOwnEntities: (state, action) => {
      // This works the same way as addMarketplaceEntities,
      // but we don't want to mix own listings with searched listings
      // (own listings data contains different info - e.g. exact location etc.)
      const apiResponse = action.payload.data;
      state.ownEntities = updatedEntities({ ...state.ownEntities }, apiResponse);
    },
  },
  extraReducers: builder => {
    // Query own listings
    builder
      .addCase(queryOwnListingsThunk.pending, (state, action) => {
        state.queryParams = action.meta.arg;
        state.queryInProgress = true;
        state.queryListingsError = null;
        state.currentPageResultIds = [];
      })
      .addCase(queryOwnListingsThunk.fulfilled, (state, action) => {
        state.currentPageResultIds = resultIds(action.payload.data);
        state.pagination = action.payload.data.meta;
        state.queryInProgress = false;
      })
      .addCase(queryOwnListingsThunk.rejected, (state, action) => {
        // eslint-disable-next-line no-console
        console.error(action.payload || action.error);
        state.queryInProgress = false;
        state.queryListingsError = action.payload;
      });

    // Open listing
    builder
      .addCase(openListingThunk.pending, (state, action) => {
        state.openingListing = action.meta.arg;
        state.openingListingError = null;
      })
      .addCase(openListingThunk.fulfilled, (state, action) => {
        const listing = action.payload.data.data;
        const updatedState = updateListingAttributes(state, listing);
        state.ownEntities = updatedState.ownEntities;
        state.openingListing = null;
      })
      .addCase(openListingThunk.rejected, (state, action) => {
        // eslint-disable-next-line no-console
        console.error(action.payload || action.error);
        state.openingListingError = {
          listingId: state.openingListing,
          error: action.payload,
        };
        state.openingListing = null;
      });

    // Close listing
    builder
      .addCase(closeListingThunk.pending, (state, action) => {
        state.closingListing = action.meta.arg;
        state.closingListingError = null;
      })
      .addCase(closeListingThunk.fulfilled, (state, action) => {
        const listing = action.payload.data.data;
        const updatedState = updateListingAttributes(state, listing);
        state.ownEntities = updatedState.ownEntities;
        state.closingListing = null;
      })
      .addCase(closeListingThunk.rejected, (state, action) => {
        // eslint-disable-next-line no-console
        console.error(action.payload || action.error);
        state.closingListingError = {
          listingId: state.closingListing,
          error: action.payload,
        };
        state.closingListing = null;
      });

    // Discard draft
    builder
      .addCase(discardDraftThunk.pending, (state, action) => {
        state.discardingDraft = action.meta.arg;
        state.discardingDraftError = null;
      })
      .addCase(discardDraftThunk.fulfilled, (state, action) => {
        state.currentPageResultIds = resultIds(action.payload.data);
        state.pagination = action.payload.meta;
        state.discardingDraft = null;
      })
      .addCase(discardDraftThunk.rejected, (state, action) => {
        // eslint-disable-next-line no-console
        console.error(action.payload || action.error);
        state.discardingDraftError = {
          listingId: state.discardingDraft,
          error: action.payload,
        };
        state.discardingDraft = null;
      });
  },
});

export const { clearOpenListingError, addOwnEntities } = manageListingsPageSlice.actions;
export default manageListingsPageSlice.reducer;

// ================ Load data ================ //

export const loadData = (params: any, search: string, config: any) => (
  dispatch: ThunkDispatch<any, any, AnyAction>,
  getState: any,
  sdk: any
) => {
  const queryParams = parse(search);
  const pageParam = queryParams.page;
  const page = typeof pageParam === 'number' ? pageParam : 1;
  dispatch(clearOpenListingError());

  const {
    aspectWidth = 1,
    aspectHeight = 1,
    variantPrefix = 'listing-card',
  } = config.layout.listingImage;
  const aspectRatio = aspectHeight / aspectWidth;

  return Promise.all([
    dispatch(fetchCurrentUser()),
    dispatch(
      queryOwnListings({
        ...queryParams,
        page,
        perPage: RESULT_PAGE_SIZE,
        include: ['images', 'currentStock'],
        'fields.image': [`variants.${variantPrefix}`, `variants.${variantPrefix}-2x`],
        ...createImageVariantConfig(`${variantPrefix}`, 400, aspectRatio),
        ...createImageVariantConfig(`${variantPrefix}-2x`, 800, aspectRatio),
        'limit.images': 1,
      })
    ),
  ])
    .then(response => {
      // const currentUser = response[0]?.data?.data;
      const ownListings = response[1]?.data?.data;
      return ownListings;
    })
    .catch((e: any) => {
      throw e;
    });
};
