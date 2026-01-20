import { fetchPageAssets } from '../../ducks/hostedAssets.duck';

export const loadData = (params: any, search: any) => (dispatch: any) => {
  const pageId = params.pageId;
  const pageAsset = { [pageId]: `content/pages/${pageId}.json` };
  const hasFallbackContent = false;
  return dispatch(fetchPageAssets(pageAsset, hasFallbackContent));
};