export { default as DynamicMap } from './DynamicGoogleMap';
export { default as StaticMap } from './StaticGoogleMap';

export const isMapsLibLoaded = (): boolean => {
  return typeof window !== 'undefined' && typeof window.google !== 'undefined' && typeof window.google.maps !== 'undefined';
};
