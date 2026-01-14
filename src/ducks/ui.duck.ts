import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// ================ Types ================ //

interface DisableScrollRequest {
  componentId: string;
  disableScrolling: boolean;
}

interface UiState {
  disableScrollRequests: DisableScrollRequest[];
}

// ================ Slice ================ //

const initialState: UiState = {
  disableScrollRequests: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    disableScrolling: (state, action: PayloadAction<{ componentId: string; disableScrolling: boolean }>) => {
      const { componentId, disableScrolling } = action.payload;
      const disableScrollRequests = state.disableScrollRequests;
      const componentIdExists = disableScrollRequests.find(c => c.componentId === componentId);

      if (componentIdExists) {
        const disableScrollRequestArray = disableScrollRequests.map(c => {
          return c.componentId === componentId ? { ...c, disableScrolling } : c;
        });
        state.disableScrollRequests = [...disableScrollRequestArray];
      } else {
        state.disableScrollRequests = [...disableScrollRequests, { componentId, disableScrolling }];
      }
    },
  },
});

// ================ Exports ================ //

export const { disableScrolling } = uiSlice.actions;
export default uiSlice.reducer;

// ================ Helper function ================ //

export const manageDisableScrolling = (componentId: string, shouldDisableScrolling: boolean) =>
  disableScrolling({ componentId, disableScrolling: shouldDisableScrolling });

// ================ Selectors ================ //

export const isScrollingDisabled = (state: { ui: UiState }): boolean => {
  const { disableScrollRequests } = state.ui;
  return disableScrollRequests.some(r => r.disableScrolling);
};

export type { UiState, DisableScrollRequest };
