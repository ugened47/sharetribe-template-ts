import memoize from 'lodash/memoize';
// @ts-ignore - seedrandom doesn't have TypeScript declarations
import seedrandom from 'seedrandom';
import type { LatLng, LatLngBounds } from '@vansite/ts-sharetribe-flex-sdk';
import { LatLng as LatLngClass, LatLngBounds as LatLngBoundsClass } from './sdkLoader';

const EARTH_RADIUS = 6371000; /* meters  */
const DEG_TO_RAD = Math.PI / 180.0;
const THREE_PI = Math.PI * 3;
const TWO_PI = Math.PI * 2;

interface LatLngLiteral {
  lat: number;
  lng: number;
}

const degToRadians = (latlng: LatLngLiteral): LatLngLiteral => {
  const { lat, lng } = latlng;
  const latR = lat * DEG_TO_RAD;
  const lngR = lng * DEG_TO_RAD;
  return { lat: latR, lng: lngR };
};

const radToDegrees = (latlngInRadians: LatLngLiteral): LatLngLiteral => {
  const { lat: latR, lng: lngR } = latlngInRadians;
  const lat = latR / DEG_TO_RAD;
  const lng = lngR / DEG_TO_RAD;
  return { lat, lng };
};

/**
 * This obfuscatedCoordinatesImpl function is a temporary solution for the coordinate obfuscation.
 * In the future, improved version needs to have protectedData working and
 * available in accepted transaction.
 *
 * Based on:
 * https://gis.stackexchange.com/questions/25877/generating-random-locations-nearby#answer-213898
 */

const obfuscatedCoordinatesImpl = (
  latlng: LatLngLiteral,
  fuzzyOffset: number,
  cacheKey: string | null
): LatLng => {
  const { lat, lng } = degToRadians(latlng);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);

  const randomizeBearing = cacheKey ? seedrandom(cacheKey)() : Math.random();
  const randomizeDistance = cacheKey
    ? seedrandom(
        cacheKey
          .split('')
          .reverse()
          .join('')
      )()
    : Math.random();

  // Randomize distance and bearing
  const distance = randomizeDistance * fuzzyOffset;
  const bearing = randomizeBearing * TWO_PI;
  const theta = distance / EARTH_RADIUS;
  const sinBearing = Math.sin(bearing);
  const cosBearing = Math.cos(bearing);
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);

  const newLat = Math.asin(sinLat * cosTheta + cosLat * sinTheta * cosBearing);
  const newLng =
    lng + Math.atan2(sinBearing * sinTheta * cosLat, cosTheta - sinLat * Math.sin(newLat));

  // Normalize -PI -> +PI radians
  const newLngNormalized = ((newLng + THREE_PI) % TWO_PI) - Math.PI;

  const result = radToDegrees({ lat: newLat, lng: newLngNormalized });
  // Convert SDK LatLng to sharetribe LatLng
  return { lat: result.lat, lng: result.lng };
};

const obfuscationKeyGetter = (
  latlng: LatLngLiteral,
  fuzzyOffset: number,
  cacheKey: string | null
): string | null => cacheKey;

const memoizedObfuscatedCoordinatesImpl = memoize(obfuscatedCoordinatesImpl, obfuscationKeyGetter);

/**
 * Make the given coordinates randomly a little bit different.
 *
 * @param latlng coordinates
 * @param fuzzyOffset configuration of how big offset should be used.
 * @param cacheKey if given, the results are memoized and
 * the same coordinates are returned for the same key as long as the
 * cache isn't cleared (e.g. with page refresh). This results in
 * e.g. same listings always getting the same obfuscated coordinates
 * if the listing id is used as the cache key.
 *
 * @return obfuscated coordinates
 */
export const obfuscatedCoordinates = (
  latlng: LatLngLiteral,
  fuzzyOffset: number,
  cacheKey: string | null = null
): LatLng => {
  return cacheKey
    ? memoizedObfuscatedCoordinatesImpl(latlng, fuzzyOffset, cacheKey)
    : obfuscatedCoordinatesImpl(latlng, fuzzyOffset, cacheKey);
};

/**
 * Query the user's current location from the browser API
 *
 * @return user's current location
 */
export const userLocation = (): Promise<LatLng> =>
  new Promise((resolve, reject) => {
    const geolocationAvailable = 'geolocation' in navigator;

    if (!geolocationAvailable) {
      reject(new Error('Geolocation not available in browser'));
      return;
    }

    // Some defaults for user's current geolocation call
    // https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition
    // Note: without high accuracy, the given location might differ quite much.
    //       We decided that true would be better default for a template app.
    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0,
    };

    const onSuccess = (position: GeolocationPosition) => {
      // Return sharetribe LatLng type (plain object)
      resolve({ lat: position.coords.latitude, lng: position.coords.longitude });
    }

    const onError = (error: GeolocationPositionError) => reject(error);

    navigator.geolocation.getCurrentPosition(onSuccess, onError, options);
  });

/**
 * Calculate a circular polyline around the given point
 *
 * See: https://stackoverflow.com/questions/7316963/drawing-a-circle-google-static-maps
 *
 * @param latlng - center of the circle
 * @param radius - radius of the circle
 *
 * @return array of `[lat, lng]` coordinate
 * pairs forming the circle
 */
export const circlePolyline = (
  latlng: LatLngLiteral,
  radius: number
): Array<[number, number]> => {
  const { lat, lng } = latlng;
  const detail = 8;
  const R = 6371;
  const pi = Math.PI;

  const _lat = (lat * pi) / 180;
  const _lng = (lng * pi) / 180;
  const d = radius / 1000 / R;

  const points: Array<[number, number]> = [];
  for (let i = 0; i <= 360; i += detail) {
    const brng = (i * pi) / 180;

    let pLat = Math.asin(
      Math.sin(_lat) * Math.cos(d) + Math.cos(_lat) * Math.sin(d) * Math.cos(brng)
    );
    const pLng =
      ((_lng +
        Math.atan2(
          Math.sin(brng) * Math.sin(d) * Math.cos(_lat),
          Math.cos(d) - Math.sin(_lat) * Math.sin(pLat)
        )) *
        180) /
      pi;
    pLat = (pLat * 180) / pi;

    points.push([pLat, pLng]);
  }

  return points;
};

/**
 * Cut some precision from bounds coordinates to tackle subtle map movements
 * when map is moved manually
 *
 * @param sdkBounds - bounds to be changed to fixed precision
 * @param fixedPrecision - integer to be used on tofixed() change.
 *
 * @return - bounds cut to given fixed precision
 */
export const sdkBoundsToFixedCoordinates = (
  sdkBounds: LatLngBounds,
  fixedPrecision: number
): LatLngBounds => {
  const fixed = (n: number): number => Number.parseFloat(n.toFixed(fixedPrecision));
  // Return sharetribe LatLngBounds type (plain object)
  return {
    ne: { lat: fixed(sdkBounds.ne.lat), lng: fixed(sdkBounds.ne.lng) },
    sw: { lat: fixed(sdkBounds.sw.lat), lng: fixed(sdkBounds.sw.lng) },
  };
};

/**
 * Check if given bounds object have the same coordinates
 *
 * @param sdkBounds1 - bounds #1 to be compared
 * @param sdkBounds2 - bounds #2 to be compared
 *
 * @return - true if bounds are the same
 */
export const hasSameSDKBounds = (sdkBounds1: LatLngBounds, sdkBounds2: LatLngBounds): boolean => {
  if (!(sdkBounds1 instanceof LatLngBoundsClass) || !(sdkBounds2 instanceof LatLngBoundsClass)) {
    return false;
  }
  return (
    sdkBounds1.ne.lat === sdkBounds2.ne.lat &&
    sdkBounds1.ne.lng === sdkBounds2.ne.lng &&
    sdkBounds1.sw.lat === sdkBounds2.sw.lat &&
    sdkBounds1.sw.lng === sdkBounds2.sw.lng
  );
};

/**
 * Return googleMapsAPIKey or mapboxAccessToken depending on which map provider is selected.
 *
 * @param mapConfig
 * @returns googleMapsAPIKey or mapboxAccessToken
 */
export const getMapProviderApiAccess = (mapConfig: {
  mapProvider: string;
  googleMapsAPIKey?: string;
  mapboxAccessToken?: string;
}): string | undefined => {
  const isGoogleMapsInUse = mapConfig.mapProvider === 'googleMaps';
  return isGoogleMapsInUse ? mapConfig.googleMapsAPIKey : mapConfig.mapboxAccessToken;
};
