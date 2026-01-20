import { fetchPageAssets } from '../../ducks/hostedAssets.duck';

export const ASSET_NAME = 'landing-page';

export const loadData = (params: any, search: any) => (dispatch: any) => {
  const pageAsset = { landingPage: `content/pages/${ASSET_NAME}.json` };
  return dispatch(fetchPageAssets(pageAsset, true));
};