export { default as DynamicMap } from './DynamicMapboxMap';
export { default as StaticMap } from './StaticMapboxMap';

export const isMapsLibLoaded = (): boolean => {
  return typeof window !== 'undefined' && typeof window.mapboxgl !== 'undefined';
};
