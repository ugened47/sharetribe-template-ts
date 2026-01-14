import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Location } from 'history';

// ================ Types ================ //

interface LocationState {
  currentLocation: Location | null;
  currentCanonicalPath: string | null;
}

interface LocationChangedAction {
  location: Location;
  canonicalPath: string;
}

// ================ Redux Toolkit Slice ================ //

const initialState: LocationState = {
  currentLocation: null,
  currentCanonicalPath: null,
};

const routingSlice = createSlice({
  name: 'routing',
  initialState,
  reducers: {
    locationChanged: (state, action: PayloadAction<LocationChangedAction>) => {
      const { location, canonicalPath } = action.payload;
      state.currentLocation = location;
      state.currentCanonicalPath = canonicalPath;
    },
  },
});

// ================ Exports ================ //

export const { locationChanged } = routingSlice.actions;
export type { LocationState };
export default routingSlice.reducer;
