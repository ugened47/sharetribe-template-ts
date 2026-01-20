import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { SharetribeSdk } from '@vansite/ts-sharetribe-flex-sdk';
import { denormalisedResponseEntities } from '../../util/data';
import { storableError } from '../../util/errors';
import { setCurrentUser } from '../../ducks/user.duck';

// ================ Async Thunks ================ //

//////////////////
// Upload Image //
//////////////////
export interface UploadImageParams {
  id: string;
  imageId: string;
  file: File;
}

export interface UploadedImage {
  id: string;
  type: string;
  attributes: any;
}

interface UploadImageResponse {
  id: string;
  uploadedImage: UploadedImage;
}

const uploadImagePayloadCreator = (
  { id, file }: { id: string; file: File },
  { rejectWithValue, extra: sdk }: { rejectWithValue: any; extra: SharetribeSdk }
): Promise<UploadImageResponse> => {
  const bodyParams = {
    image: file,
  };
  const queryParams = {
    expand: true,
    'fields.image': ['variants.square-small', 'variants.square-small2x'],
  };

  return sdk.images
    .upload(bodyParams, queryParams)
    .then(resp => {
      const uploadedImage = resp.data.data;
      return { id, uploadedImage };
    })
    .catch(e => {
      return rejectWithValue({ id, error: storableError(e) });
    });
};

export const uploadImageThunk = createAsyncThunk<
  UploadImageResponse,
  { id: string; file: File },
  { state: any; extra: SharetribeSdk }
>(
  'ProfileSettingsPage/uploadImage',
  uploadImagePayloadCreator
);
// Backward compatible wrapper for the uploadImage thunk
export const uploadImage = (actionPayload: { id: string; imageId?: string; file: File }) => (dispatch: any) => {
  return dispatch(uploadImageThunk(actionPayload));
};

////////////////////
// Update Profile //
////////////////////
interface UpdateProfileParams {
  firstName?: string;
  lastName?: string;
  displayName?: string | null;
  bio?: string;
  publicData?: any;
  profileImageId?: string;
}

const updateProfilePayloadCreator = (
  actionPayload: UpdateProfileParams,
  { dispatch, rejectWithValue, extra: sdk }: { dispatch: any; rejectWithValue: any; extra: SharetribeSdk }
): Promise<any> => {
  const queryParams = {
    expand: true,
    include: ['profileImage'],
    'fields.image': ['variants.square-small', 'variants.square-small2x'],
  };

  // Convert null to undefined for displayName to match SDK type expectations
  const sdkPayload = {
    ...actionPayload,
    displayName: actionPayload.displayName ?? undefined,
  };

  return sdk.currentUser
    .updateProfile(sdkPayload, queryParams)
    .then(response => {
      const entities = denormalisedResponseEntities(response as any);
      if (entities.length !== 1) {
        throw new Error('Expected a resource in the sdk.currentUser.updateProfile response');
      }
      const currentUser = entities[0];

      // Update current user in state.user.currentUser through user.duck.js
      dispatch(setCurrentUser(currentUser as any));
      return response;
    })
    .catch(e => {
      return rejectWithValue(storableError(e));
    });
};

export const updateProfileThunk = createAsyncThunk<
  any,
  UpdateProfileParams,
  { state: any; extra: SharetribeSdk }
>(
  'ProfileSettingsPage/updateProfile',
  updateProfilePayloadCreator
);
// Backward compatible wrapper for the updateProfile thunk
export const updateProfile = (actionPayload: UpdateProfileParams) => (dispatch: any) => {
  return dispatch(updateProfileThunk(actionPayload));
};

// ================ Slice ================ //

interface ProfileSettingsPageState {
  image: {
    id?: string;
    imageId?: string;
    file?: File;
    uploadedImage?: UploadedImage;
  } | null;
  uploadImageError: any;
  uploadInProgress: boolean;
  updateInProgress: boolean;
  updateProfileError: any;
}

const initialState: ProfileSettingsPageState = {
  image: null,
  uploadImageError: null,
  uploadInProgress: false,
  updateInProgress: false,
  updateProfileError: null,
};

const profileSettingsPageSlice = createSlice({
  name: 'ProfileSettingsPage',
  initialState,
  reducers: {
    clearUpdatedForm: state => {
      state.updateProfileError = null;
      state.uploadImageError = null;
    },
  },
  extraReducers: builder => {
    builder
      // uploadImage cases
      .addCase(uploadImageThunk.pending, (state, action) => {
        const { id, file } = action.meta.arg;
        state.image = { id, file };
        state.uploadInProgress = true;
        state.uploadImageError = null;
      })
      .addCase(uploadImageThunk.fulfilled, (state, action) => {
        const { id, uploadedImage } = action.payload;
        const { file } = state.image || {};
        state.image = { id, imageId: uploadedImage.id, file, uploadedImage };
        state.uploadInProgress = false;
      })
      .addCase(uploadImageThunk.rejected, (state, action) => {
        state.image = null;
        state.uploadInProgress = false;
        state.uploadImageError = (action.payload as { id: string; error: any })?.error;
      })
      // updateProfile cases
      .addCase(updateProfileThunk.pending, state => {
        state.updateInProgress = true;
        state.updateProfileError = null;
      })
      .addCase(updateProfileThunk.fulfilled, state => {
        state.image = null;
        state.updateInProgress = false;
      })
      .addCase(updateProfileThunk.rejected, (state, action) => {
        state.image = null;
        state.updateInProgress = false;
        state.updateProfileError = action.payload as any;
      });
  },
});

export const { clearUpdatedForm } = profileSettingsPageSlice.actions;
export default profileSettingsPageSlice.reducer;
