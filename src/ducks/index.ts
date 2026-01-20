/**
 * Import reducers from shared ducks modules (default export)
 * We are following Ducks module proposition:
 * https://github.com/erikras/ducks-modular-redux
 */

import auth, { AuthState } from './auth.duck';
import emailVerification from './emailVerification.duck';
import routing from './routing.duck';
import ui, { UiState } from './ui.duck';
import hostedAssets from './hostedAssets.duck';
import marketplaceData, { MarketplaceDataState } from './marketplaceData.duck';
import paymentMethods from './paymentMethods.duck';
import stripe from './stripe.duck';
import stripeConnectAccount from './stripeConnectAccount.duck';
import user, { UserState } from './user.duck';

export {
  auth,
  emailVerification,
  routing,
  ui,
  hostedAssets,
  marketplaceData,
  paymentMethods,
  stripe,
  stripeConnectAccount,
  user,
};

// Combined RootState type for the entire Redux store
export interface RootState {
  auth: AuthState;
  user: UserState;
  ui: UiState;
  routing: any;
  hostedAssets: any;
  marketplaceData: MarketplaceDataState;
  paymentMethods: any;
  stripe: any;
  stripeConnectAccount: any;
  emailVerification: any;
}
