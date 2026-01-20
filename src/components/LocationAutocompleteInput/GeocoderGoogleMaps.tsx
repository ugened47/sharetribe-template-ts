import React from 'react';
import classNames from 'classnames';
import * as googleMapsUtil from '../../util/googleMaps';
import { userLocation } from '../../util/maps';
import { propTypes } from '../../util/types';
import { LatLng } from '../../util/sdkLoader';

import css from './LocationAutocompleteInput.module.css';

export const CURRENT_LOCATION_ID = 'current-location';

export interface GeocoderAttributionProps {
  rootClassName?: string;
  className?: string;
  useDarkText?: boolean;
}

// When displaying data from the Google Maps Places API, and
// attribution is required next to the results.
// See: https://developers.google.com/places/web-service/policies#powered
export const GeocoderAttribution: React.FC<GeocoderAttributionProps> = props => {
  const { rootClassName, className, useDarkText } = props;
  const classes = classNames(rootClassName || css.poweredByGoogle, className, {
    [css.invert]: useDarkText,
  });
  return <div className={classes} />;
};

// Prediction type for Google Maps
export interface GoogleMapsPrediction {
  placePrediction: {
    placeId: string;
    text: {
      text: string;
    };
  };
  predictionPlace?: {
    address?: string;
  };
  id?: string;
}

interface PlacePredictionsResult {
  search: string;
  predictions: GoogleMapsPrediction[];
}

interface CountryLimit {
  includedRegionCodes?: string[];
}

/**
 * A forward geocoding (place name -> coordinates) implementation
 * using the Google Maps Places API.
 */
class GeocoderGoogleMaps {
  sessionToken: any;

  constructor() {
    this.sessionToken = null;
  }

  getSessionToken(): any {
    this.sessionToken =
      this.sessionToken || new (window.google as any).maps.places.AutocompleteSessionToken();
    return this.sessionToken;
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
  getPlacePredictions(search: string, countryLimit?: string[]): Promise<PlacePredictionsResult> {
    const limitCountriesMaybe: CountryLimit = countryLimit
      ? {
          includedRegionCodes: countryLimit,
        }
      : {};

    return googleMapsUtil
      .getPlacePredictions(search, this.getSessionToken(), limitCountriesMaybe as any)
      .then(results => {
        return {
          search,
          predictions: (results as any).predictions,
        };
      });
  }

  /**
   * Get the ID of the given prediction.
   */
  getPredictionId(prediction: GoogleMapsPrediction): string {
    if (prediction.predictionPlace) {
      // default prediction defined above
      return prediction.id || '';
    }
    return prediction.placePrediction.placeId;
  }

  /**
   * Get the address text of the given prediction.
   */
  getPredictionAddress(prediction: GoogleMapsPrediction): string {
    if (prediction.predictionPlace) {
      // default prediction defined above
      return prediction.predictionPlace.address || '';
    }
    // prediction from Google Maps Places API

    return prediction.placePrediction.text.text;
  }

  /**
   * Fetch or read place details from the selected prediction.
   *
   * @param {Object} prediction selected prediction object
   *
   * @return {Promise<util.propTypes.place>} a place object
   */
  getPlaceDetails(
    prediction: GoogleMapsPrediction,
    currentLocationBoundsDistance?: number
  ): Promise<any> {
    if (this.getPredictionId(prediction) === CURRENT_LOCATION_ID) {
      return userLocation().then(sharetribeLatLng => {
        // Convert sharetribe LatLng to SDK LatLng
        const sdkLatLng = new LatLng(Number(sharetribeLatLng.lat), Number(sharetribeLatLng.lng));
        return {
          address: '',
          origin: sharetribeLatLng,
          bounds: googleMapsUtil.locationBounds(sdkLatLng, currentLocationBoundsDistance || 0),
        };
      });
    }

    if (prediction.predictionPlace) {
      return Promise.resolve(prediction.predictionPlace);
    }

    return googleMapsUtil.getPlaceDetails(this.getPredictionId(prediction)).then(place => {
      this.sessionToken = null;
      return place;
    });
  }
}

export default GeocoderGoogleMaps;
