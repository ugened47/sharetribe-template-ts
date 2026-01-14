import type { LatLng, LatLngBounds } from '@vansite/ts-sharetribe-flex-sdk';
import { LatLng as LatLngClass, LatLngBounds as LatLngBoundsClass } from '../util/sdkLoader';

const isDev = process.env.NODE_ENV === 'development';

// Extend Window interface for Google Maps
declare global {
  interface Window {
    google: {
      maps: {
        places: {
          Place: new (options: { id: string }) => {
            fetchFields: (options: { fields: string[] }) => Promise<void>;
            formattedAddress: string;
            location: {
              lat: () => number;
              lng: () => number;
            };
            viewport: {
              getNorthEast: () => { lat: () => number; lng: () => number };
              getSouthWest: () => { lat: () => number; lng: () => number };
            };
          };
          AutocompleteSuggestion: {
            fetchAutocompleteSuggestions: (request: {
              input: string;
              sessionToken?: unknown;
              [key: string]: unknown;
            }) => Promise<{
              suggestions: Array<{ placeId: string }>;
            }>;
          };
        };
        LatLng: new (lat: number, lng: number) => {
          lat: () => number;
          lng: () => number;
        };
        LatLngBounds: new (ne: { lat: () => number; lng: () => number }, sw: { lat: () => number; lng: () => number }) => {
          getNorthEast: () => { lat: () => number; lng: () => number };
          getSouthWest: () => { lat: () => number; lng: () => number };
        };
        Circle: new (options: { center: unknown; radius: number }) => {
          getBounds: () => {
            getNorthEast: () => { lat: () => number; lng: () => number };
            getSouthWest: () => { lat: () => number; lng: () => number };
          };
        };
      };
    };
  }
}

interface GooglePlace {
  formattedAddress?: string;
  location?: {
    lat: () => number;
    lng: () => number;
  };
  viewport?: {
    getNorthEast: () => { lat: () => number; lng: () => number };
    getSouthWest: () => { lat: () => number; lng: () => number };
  };
}

interface PlaceDetailsResult {
  address: string;
  origin: LatLng | null;
  bounds: LatLngBounds | null;
}

interface PlacePredictionsResult {
  search: string;
  predictions: Array<{ placeId: string }>;
}

/**
 * Extracts the geographic location (origin) from a Google Maps Place object
 * using the new Google Places API structure, and converts it into an SDKLatLng object.
 *
 * @param place - An instance of the Google Maps Place class.
 * @returns An SDKLatLng object representing the latitude and longitude
 *                           of the place's location.
 *                           Returns null if the place or its location is invalid.
 */
const placeOrigin = (place: GooglePlace): InstanceType<typeof LatLngClass> | null => {
  if (place && place.location) {
    return new LatLngClass(place.location.lat(), place.location.lng());
  }
  return null;
};

/**
 * Extracts the viewport bounds from a Google Maps Place object using the new Places API,
 * and converts them into an SDKLatLngBounds object.
 *
 * @param place - An instance of the Google Maps Place class.
 * @returns An SDKLatLngBounds object representing the northeast and
 *                                 southwest corners of the place's viewport.
 *                                 Returns null if the place or its viewport is invalid.
 */
const placeBounds = (place: GooglePlace): InstanceType<typeof LatLngBoundsClass> | null => {
  if (place && place.viewport) {
    const ne = place.viewport.getNorthEast();
    const sw = place.viewport.getSouthWest();
    return new LatLngBoundsClass(
      new LatLngClass(ne.lat(), ne.lng()),
      new LatLngClass(sw.lat(), sw.lng())
    );
  }
  return null;
};

/**
 * Fetches detailed information about a specific place using the new Google Maps Places API.
 *
 * @param placeId - ID for a place received from the
 * autocomplete service
 * @returns A promise that resolves to an object containing:
 *   - `adress` (string): The formatted address of the place.
 *   - `origin` (object): The geographic origin of the place (calculated using `placeOrigin`).
 *   - `bounds` (object): The viewport bounds of the place (calculated using `placeBounds`).
 */
export const getPlaceDetails = async (placeId: string): Promise<PlaceDetailsResult | Error> => {
  try {
    const place = new window.google.maps.places.Place({ id: placeId });
    const fields = ['addressComponents', 'formattedAddress', 'viewport', 'id', 'location'];

    await place.fetchFields({ fields: fields });

    // Convert SDK types to sharetribe types for return
    const sdkOrigin = placeOrigin(place);
    const sdkBounds = placeBounds(place);

    // Convert SDK LatLng to sharetribe LatLng (ensure numbers)
    const origin: LatLng | null = sdkOrigin
      ? { lat: Number(sdkOrigin.lat), lng: Number(sdkOrigin.lng) }
      : null;

    // Convert SDK LatLngBounds to sharetribe LatLngBounds (ensure numbers)
    const bounds: LatLngBounds | null = sdkBounds
      ? {
          ne: { lat: Number(sdkBounds.ne.lat), lng: Number(sdkBounds.ne.lng) },
          sw: { lat: Number(sdkBounds.sw.lat), lng: Number(sdkBounds.sw.lng) },
        }
      : null;

    return {
      address: place.formattedAddress as string,
      origin,
      bounds,
    };
  } catch (error) {
    if (isDev) {
      console.error(`Could not get details for place id "${placeId}": `, error);
    }
    return error as Error;
  }
};

/**
 * Fetches autocomplete predictions using the new Google Places API.
 *
 * @param search - Place name or address to search
 * @param sessionToken - Token to tie different autocomplete character searches together
 * with getPlaceDetails call
 * @param searchConfigurations - Defines the search configurations that can be used with
 * the autocomplete service. Used to restrict search to specific region (or regions).
 *
 * @returns - An object containing the original search query and predictions array:
 *   - `search` (string): The search query.
 *   - `predictions` (array): An array of prediction objects returned from the Google Places API.
 */
export const getPlacePredictions = async (
  search: string,
  sessionToken: unknown | null,
  searchConfigurations: Record<string, unknown>
): Promise<PlacePredictionsResult | Error> => {
  try {
    const sessionTokenMaybe = sessionToken ? { sessionToken } : {};
    const request = {
      input: search,
      ...searchConfigurations,
      ...sessionTokenMaybe,
    };

    const {
      suggestions,
    } = await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);

    return {
      search,
      predictions: suggestions || [],
    };
  } catch (error) {
    if (isDev) {
      console.error(
        `Could not get autocomplete suggestions using search query "${search}": `,
        error
      );
    }
    return error as Error;
  }
};

/**
 * Deprecation: use function from src/util/maps.js
 * Cut some precision from bounds coordinates to tackle subtle map movements
 * when map is moved manually
 *
 * @param sdkBounds - bounds to be changed to fixed precision
 * @param fixedPrecision - integer to be used on tofixed() change.
 *
 * @return - bounds cut to given fixed precision
 */
export const sdkBoundsToFixedCoordinates = (
  sdkBounds: InstanceType<typeof LatLngBoundsClass>,
  fixedPrecision: number
): InstanceType<typeof LatLngBoundsClass> => {
  const fixed = (n: string | number): number => Number.parseFloat(Number(n).toFixed(fixedPrecision));
  const ne = new LatLngClass(fixed(sdkBounds.ne.lat), fixed(sdkBounds.ne.lng));
  const sw = new LatLngClass(fixed(sdkBounds.sw.lat), fixed(sdkBounds.sw.lng));

  return new LatLngBoundsClass(ne, sw);
};

/**
 * Deprecation: use function from src/util/maps.js
 * Check if given bounds object have the same coordinates
 *
 * @param sdkBounds1 - bounds #1 to be compared
 * @param sdkBounds2 - bounds #2 to be compared
 *
 * @return - true if bounds are the same
 */
export const hasSameSDKBounds = (
  sdkBounds1: InstanceType<typeof LatLngBoundsClass>,
  sdkBounds2: InstanceType<typeof LatLngBoundsClass>
): boolean => {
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
 * Calculate a bounding box in the given location
 *
 * @param center - center of the bounding box
 * @param distance - distance in meters from the center to
 * the sides of the bounding box
 *
 * @return bounding box around the given location
 *
 */
export const locationBounds = (
  latlng: InstanceType<typeof LatLngClass>,
  distance: number
): InstanceType<typeof LatLngBoundsClass> => {
  const bounds = new window.google.maps.Circle({
    center: { lat: latlng.lat, lng: latlng.lng },
    radius: distance,
  }).getBounds();

  const ne = bounds.getNorthEast();
  const sw = bounds.getSouthWest();

  return new LatLngBoundsClass(new LatLngClass(ne.lat(), ne.lng()), new LatLngClass(sw.lat(), sw.lng()));
};

interface Offset {
  x: number;
  y: number;
}

interface GetPixelPositionOffsetFunction {
  (width: number, height: number): Offset;
}

interface OverlayViewProps {
  getPixelPositionOffset?: GetPixelPositionOffsetFunction;
  bounds?: LatLngBounds;
  position?: LatLng;
}

interface MapCanvasProjection {
  fromLatLngToDivPixel(latlng: LatLng): { x: number; y: number } | null;
}

/**
 * Helper functions for handling Google OverlayView.
 * Based on https://github.com/tomchentw/react-google-maps/blob/v9.4.5/src/utils/OverlayViewHelper.js
 *
 * @param containerElement - map container
 * @param props - map props
 * @return position offset to allow custom position for the OverlayView
 */
export const getOffsetOverride = (
  containerElement: { offsetWidth: number; offsetHeight: number },
  props: OverlayViewProps
): Offset => {
  const { getPixelPositionOffset } = props;
  //
  // Allows the component to control the visual position of the OverlayView
  // relative to the LatLng pixel position.
  //
  if (typeof getPixelPositionOffset === 'function') {
    return getPixelPositionOffset(containerElement.offsetWidth, containerElement.offsetHeight);
  } else {
    return {} as Offset;
  }
};

/**
 * Helper functions for handling Google OverlayView
 * Based on https://github.com/tomchentw/react-google-maps/blob/v9.4.5/src/utils/OverlayViewHelper.js
 *
 * @param mapCanvasProjection - map projection.
 * @param offset - position offset on map canvas.
 * @param bounds - map bounds.
 *
 * @return styles to render the overlay within the projection.
 */
const getLayoutStylesByBounds = (
  mapCanvasProjection: MapCanvasProjection,
  offset: Offset,
  bounds: InstanceType<typeof LatLngBoundsClass>
): Record<string, string> => {
  // Convert SDK LatLng to plain object for Google Maps API (ensure numbers)
  const neLatLng: LatLng = { lat: Number(bounds.ne.lat), lng: Number(bounds.ne.lng) };
  const swLatLng: LatLng = { lat: Number(bounds.sw.lat), lng: Number(bounds.sw.lng) };
  const ne = mapCanvasProjection.fromLatLngToDivPixel(neLatLng);
  const sw = mapCanvasProjection.fromLatLngToDivPixel(swLatLng);
  if (ne && sw) {
    return {
      left: `${sw.x + offset.x}px`,
      top: `${ne.y + offset.y}px`,
      width: `${ne.x - sw.x - offset.x}px`,
      height: `${sw.y - ne.y - offset.y}px`,
    };
  }
  return {
    left: `-9999px`,
    top: `-9999px`,
  };
};

/**
 * Helper functions for handling Google OverlayView
 * Based on https://github.com/tomchentw/react-google-maps/blob/v9.4.5/src/utils/OverlayViewHelper.js
 *
 * @param mapCanvasProjection - map projection.
 * @param offset - position offset on map canvas.
 * @param position - map position/location.
 *
 * @return  styles to render single coordinate pair within the projection.
 */
const getLayoutStylesByPosition = (
  mapCanvasProjection: MapCanvasProjection,
  offset: Offset,
  position: LatLng
): Record<string, string> => {
  const point = mapCanvasProjection.fromLatLngToDivPixel(position);
  if (point) {
    const { x, y } = point;
    return {
      left: `${x + offset.x}px`,
      top: `${y + offset.y}px`,
    };
  }
  return {
    left: `-9999px`,
    top: `-9999px`,
  };
};

/**
 * Helper functions for handling Google OverlayView
 * Based on https://github.com/tomchentw/react-google-maps/blob/v9.4.5/src/utils/OverlayViewHelper.js
 *
 * @param mapCanvasProjection - map projection.
 * @param offset - position offset on map canvas.
 * @param props - map props.
 *
 * @return styles to render an area or a single coordinate pair within the projection.
 */
export const getLayoutStyles = (
  mapCanvasProjection: MapCanvasProjection,
  offset: Offset,
  props: OverlayViewProps
): Record<string, string> => {
  if (props.bounds) {
    // Convert sharetribe LatLngBounds to SDK LatLngBounds
    const sdkBounds = new LatLngBoundsClass(
      new LatLngClass(Number(props.bounds.ne.lat), Number(props.bounds.ne.lng)),
      new LatLngClass(Number(props.bounds.sw.lat), Number(props.bounds.sw.lng))
    );
    return getLayoutStylesByBounds(mapCanvasProjection, offset, sdkBounds);
  } else if (props.position) {
    // Convert sharetribe LatLng to sharetribe LatLng (already correct type)
    return getLayoutStylesByPosition(mapCanvasProjection, offset, props.position);
  }

  return {
    left: `-9999px`,
    top: `-9999px`,
  };
};
