import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { userLocation } from '../../util/maps';
import { propTypes } from '../../util/types';

const { LatLng: SDKLatLng, LatLngBounds: SDKLatLngBounds } = sdkTypes;

export const CURRENT_LOCATION_ID = 'current-location';

const GENERATED_BOUNDS_DEFAULT_DISTANCE = 500; // meters
// Distances for generated bounding boxes for different Mapbox place types
const PLACE_TYPE_BOUNDS_DISTANCES: Record<string, number> = {
  address: 500,
  country: 2000,
  region: 2000,
  postcode: 2000,
  district: 2000,
  place: 2000,
  locality: 2000,
  neighborhood: 2000,
  poi: 2000,
  'poi.landmark': 2000,
};

// Mapbox prediction types
export interface MapboxPrediction {
  id?: string;
  center?: number[];
  bbox?: number[];
  place_type?: string[];
  place_name?: string;
  predictionPlace?: {
    address?: string;
  };
}

interface PlacePredictionsResult {
  search: string;
  predictions: MapboxPrediction[];
}

const locationBounds = (
  latlng: { lat: number; lng: number } | null,
  distance: number
): any | null => {
  if (!latlng) {
    return null;
  }

  const bounds = new (window as any).mapboxgl.LngLat(latlng.lng, latlng.lat).toBounds(distance);
  return new SDKLatLngBounds(
    new SDKLatLng(bounds.getNorth(), bounds.getEast()),
    new SDKLatLng(bounds.getSouth(), bounds.getWest())
  );
};

const placeOrigin = (prediction: MapboxPrediction): { lat: number; lng: number } | null => {
  if (prediction && Array.isArray(prediction.center) && prediction.center.length === 2) {
    // Coordinates in Mapbox features are represented as [longitude, latitude].
    const latlng = new SDKLatLng(prediction.center[1], prediction.center[0]);
    return { lat: typeof latlng.lat === 'number' ? latlng.lat : parseFloat(latlng.lat as string), lng: typeof latlng.lng === 'number' ? latlng.lng : parseFloat(latlng.lng as string) };
  }
  return null;
};

const placeBounds = (prediction: MapboxPrediction): any | null => {
  if (prediction) {
    if (Array.isArray(prediction.bbox) && prediction.bbox.length === 4) {
      // Bounds in Mapbox features are represented as [minX, minY, maxX, maxY]
      return new SDKLatLngBounds(
        new SDKLatLng(prediction.bbox[3], prediction.bbox[2]),
        new SDKLatLng(prediction.bbox[1], prediction.bbox[0])
      );
    } else {
      // If bounds are not available, generate them around the origin

      // Resolve bounds distance based on place type
      const placeType = Array.isArray(prediction.place_type) && prediction.place_type[0];

      const distance =
        (placeType && PLACE_TYPE_BOUNDS_DISTANCES[placeType]) || GENERATED_BOUNDS_DEFAULT_DISTANCE;

      return locationBounds(placeOrigin(prediction), distance);
    }
  }
  return null;
};

export const GeocoderAttribution: React.FC = () => null;

/**
 * A forward geocoding (place name -> coordinates) implementation
 * using the Mapbox Geocoding API.
 */
class GeocoderMapbox {
  _client: any = null;

  getClient(): any {
    const libLoaded = typeof window !== 'undefined' && (window as any).mapboxgl && (window as any).mapboxSdk;
    if (!libLoaded) {
      throw new Error('Mapbox libraries are required for GeocoderMapbox');
    }
    if (!this._client && (window as any)?.mapboxgl?.accessToken) {
      this._client = (window as any).mapboxSdk({
        accessToken: (window as any).mapboxgl.accessToken,
      });
    }
    return this._client;
  }

  // Public API
  //

  /**
   * Search places with the given name.
   *
   * @param {String} search query for place names
   *
   * @return {Promise<{ search: String, predictions: Array<Object>}>}
   * results of the geocoding, should have the original search query
   * and an array of predictions. The format of the predictions is
   * only relevant for the `getPlaceDetails` function below.
   */
  getPlacePredictions(
    search: string,
    countryLimit?: string[],
    locale?: string
  ): Promise<PlacePredictionsResult> {
    const limitCountriesMaybe = countryLimit ? { countries: countryLimit } : {};

    return this.getClient()
      .geocoding.forwardGeocode({
        query: search,
        limit: 5,
        ...limitCountriesMaybe,
        language: [locale || 'en'],
      })
      .send()
      .then((response: any) => {
        return {
          search,
          predictions: response.body.features,
        };
      });
  }

  /**
   * Get the ID of the given prediction.
   */
  getPredictionId(prediction: MapboxPrediction): string {
    return prediction.id || '';
  }

  /**
   * Get the address text of the given prediction.
   */
  getPredictionAddress(prediction: MapboxPrediction): string {
    if (prediction.predictionPlace) {
      // default prediction defined above
      return prediction.predictionPlace.address || '';
    }
    // prediction from Mapbox geocoding API
    return prediction.place_name || '';
  }

  /**
   * Fetch or read place details from the selected prediction.
   *
   * @param {Object} prediction selected prediction object
   *
   * @return {Promise<util.propTypes.place>} a place object
   */
  getPlaceDetails(
    prediction: MapboxPrediction,
    currentLocationBoundsDistance?: number
  ): Promise<any> {
    if (this.getPredictionId(prediction) === CURRENT_LOCATION_ID) {
      return userLocation().then(latlng => {
        return {
          address: '',
          origin: latlng,
          bounds: locationBounds(latlng, currentLocationBoundsDistance || 500),
        };
      });
    }

    if (prediction.predictionPlace) {
      return Promise.resolve(prediction.predictionPlace);
    }

    return Promise.resolve({
      address: this.getPredictionAddress(prediction),
      origin: placeOrigin(prediction),
      bounds: placeBounds(prediction),
    });
  }
}

export default GeocoderMapbox;
