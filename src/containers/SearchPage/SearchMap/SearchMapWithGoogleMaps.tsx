import React, { Component } from 'react';
import ReactDOM from 'react-dom';
import invariant from 'invariant';
import isEqual from 'lodash/isEqual';
import classNames from 'classnames';

import { sdkTypes, LatLng, LatLngBounds } from '@vansite/ts-sharetribe-flex-sdk';
import { parse } from '../../../util/urlHelpers';
import { sdkBoundsToFixedCoordinates, hasSameSDKBounds } from '../../../util/maps';
import { getOffsetOverride, getLayoutStyles } from '../../../util/googleMaps';

import SearchMapPriceLabel from '../SearchMapPriceLabel/SearchMapPriceLabel';
import SearchMapInfoCard from '../SearchMapInfoCard/SearchMapInfoCard';
import SearchMapGroupLabel from '../SearchMapGroupLabel/SearchMapGroupLabel';
import { groupedByCoordinates, reducedToArray } from './SearchMap.helpers';
import css from './SearchMapWithGoogleMaps.module.css';

export const LABEL_HANDLE = 'SearchMapLabel';
export const INFO_CARD_HANDLE = 'SearchMapInfoCard';
const BOUNDS_FIXED_PRECISION = 8;

// Panes on Google Maps specify the stacking order for different layers on the map.
// https://developers.google.com/maps/documentation/javascript/customoverlays#intitialize
//
// Google Maps uses 5 different panes:
// 'mapPane', 'overlayLayer', 'markerLayer', 'overlayMouseTarget', 'floatPane'
// We only need the last 2:
// - 'overlayMouseTarget': for the SearchMapPriceLabelWithOverlay & SearchMapGroupLabelWithOverlay.
// - 'floatPane': to render InfoCardComponent on top of price and group labels.
const OVERLAY_MOUSE_TARGET = 'overlayMouseTarget'; // Stacking order: 4
const FLOAT_PANE = 'floatPane'; // Stacking order: 5

const { LatLng: SDKLatLng, LatLngBounds: SDKLatLngBounds } = sdkTypes;

/**
 * Fit part of map (descriped with bounds) to visible map-viewport
 *
 * @param {Object} map - map that needs to be centered with given bounds
 * @param {SDK.LatLngBounds} bounds - the area that needs to be visible when map loads.
 */
export const fitMapToBounds = (
  map: google.maps.Map | null,
  bounds: LatLngBounds | null | undefined,
  options: { padding?: number | null }
) => {
  const { padding } = options;

  const { ne, sw } = bounds || {};
  // map bounds as string literal for google.maps
  const mapBounds =
    bounds && ne && sw ? { north: ne.lat, east: ne.lng, south: sw.lat, west: sw.lng } : null;

  // If bounds are given, use it (defaults to center & zoom).
  if (map && mapBounds) {
    if (padding == null) {
      map.fitBounds(mapBounds);
    } else {
      map.fitBounds(mapBounds, padding);
    }
  }
};

/**
 * Convert Google formatted LatLng object to Sharetribe SDK's LatLng coordinate format
 *
 * @param {LatLng} googleLatLng - Google Maps LatLng
 *
 * @return {SDKLatLng} - Converted latLng coordinate
 */
export const googleLatLngToSDKLatLng = (googleLatLng: google.maps.LatLng | null): LatLng | null => {
  if (!googleLatLng) {
    return null;
  }
  const lat = typeof googleLatLng.lat() === 'number' ? googleLatLng.lat() : Number(googleLatLng.lat());
  const lng = typeof googleLatLng.lng() === 'number' ? googleLatLng.lng() : Number(googleLatLng.lng());
  return new SDKLatLng(lat, lng) as LatLng;
};

/**
 * Convert Google formatted bounds object to Sharetribe SDK's bounds format
 *
 * @param {LatLngBounds} googleBounds - Google Maps LatLngBounds
 *
 * @return {SDKLatLngBounds} - Converted bounds
 */
export const googleBoundsToSDKBounds = (
  googleBounds: google.maps.LatLngBounds | null
): LatLngBounds | null => {
  if (!googleBounds) {
    return null;
  }
  const ne = googleBounds.getNorthEast();
  const sw = googleBounds.getSouthWest();
  const neLat = typeof ne.lat() === 'number' ? ne.lat() : Number(ne.lat());
  const neLng = typeof ne.lng() === 'number' ? ne.lng() : Number(ne.lng());
  const swLat = typeof sw.lat() === 'number' ? sw.lat() : Number(sw.lat());
  const swLng = typeof sw.lng() === 'number' ? sw.lng() : Number(sw.lng());
  return new SDKLatLngBounds(
    new SDKLatLng(neLat, neLng),
    new SDKLatLng(swLat, swLng)
  ) as LatLngBounds;
};

export const getMapBounds = (map: google.maps.Map) => googleBoundsToSDKBounds(map.getBounds() || null);
export const getMapCenter = (map: google.maps.Map) =>
  googleLatLngToSDKLatLng(map.getCenter() || null);

/**
 * Check if map library is loaded
 */
export const isMapsLibLoaded = () =>
  typeof window !== 'undefined' && window.google && window.google.maps;

/**
 * To render HTML on top of Google Maps, we need use OverlayView.
 * Note: we don't extend the OverlayView directly, because then
 * the class should be defined inside initializeMap function.
 */

interface CustomOverlayViewProps {
  map: google.maps.Map;
  mapPaneName: string;
  position: google.maps.LatLngLiteral;
  getPixelPositionOffset?: (width: number, height: number) => { x: number; y: number };
  children: React.ReactNode;
  styles?: React.CSSProperties;
}

interface CustomOverlayViewState {
  overlayView: google.maps.OverlayView;
}

class CustomOverlayView extends Component<CustomOverlayViewProps, CustomOverlayViewState> {
  private containerElement: HTMLDivElement | null = null;

  constructor(props: CustomOverlayViewProps, context: any) {
    super(props, context);
    const overlayView = new window.google!.maps.OverlayView();

    overlayView.onAdd = this.onAdd.bind(this);
    overlayView.draw = this.draw.bind(this);
    overlayView.onRemove = this.onRemove.bind(this);
    this.onPositionElement = this.onPositionElement.bind(this);

    // You must call setMap() with a valid Map object to trigger the call to
    // the onAdd() method and setMap(null) in order to trigger the onRemove() method.
    overlayView.setMap(props.map);
    this.state = { overlayView };
  }

  onRemove() {
    if (this.containerElement && this.containerElement.parentNode) {
      this.containerElement.parentNode.removeChild(this.containerElement);
    }
    //Remove `unmountComponentAtNode` for react version 16
    //I decided to keep the code here incase React decides not to give out warning when `unmountComponentAtNode` in newer version
    if (typeof ReactDOM.unmountComponentAtNode !== 'undefined') {
      ReactDOM.unmountComponentAtNode(this.containerElement!);
    }
    this.containerElement = null;
  }

  onAdd() {
    this.containerElement = document.createElement(`div`);
    this.containerElement.style.position = `absolute`;

    const { mapPaneName, styles } = this.props;
    if (styles) {
      Object.assign(this.containerElement.style, styles);
    }

    invariant(
      !!mapPaneName,
      `OverlayView requires either props.mapPaneName or props.defaultMapPaneName but got %s`,
      mapPaneName
    );

    const mapPanes = this.state.overlayView.getPanes();
    if (mapPanes) {
      const pane = mapPanes[mapPaneName as keyof google.maps.MapPanes];
      if (pane) {
        pane.appendChild(this.containerElement);
        this.onPositionElement();
        this.forceUpdate();
      }
    }
  }

  onPositionElement() {
    // https://developers.google.com/maps/documentation/javascript/3.exp/reference#MapCanvasProjection
    const mapCanvasProjection = this.state.overlayView.getProjection();

    const offset = {
      ...getOffsetOverride(this.containerElement!, this.props),
      x: 0,
      y: 0,
    };
    const layoutStyles = getLayoutStyles(mapCanvasProjection, offset, this.props);
    if (this.containerElement) {
      Object.assign(this.containerElement.style, layoutStyles);
    }
  }

  draw() {
    // https://developers.google.com/maps/documentation/javascript/3.exp/reference#MapPanes
    const mapPanes = this.state.overlayView.getPanes();
    // Add conditional to ensure panes and container exist before drawing
    if (mapPanes && this.containerElement) {
      this.onPositionElement();
    }
  }

  render() {
    if (this.containerElement) {
      return ReactDOM.createPortal(
        React.Children.only(this.props.children),
        this.containerElement
      );
    }
    return false;
  }
}

/**
 * Center label so that caret is pointing to correct pixel.
 * (vertical positioning: height + arrow)
 */
const getPixelPositionOffset = (width: number, height: number) => {
  return { x: -1 * (width / 2), y: -1 * (height + 3) };
};

/**
 * GoogleMaps need to use Google specific OverlayView components and therefore we need to
 * reduce flickering / rerendering of these overlays through 'shouldComponentUpdate'
 */

interface SearchMapPriceLabelWithOverlayProps {
  position: google.maps.LatLngLiteral;
  map: google.maps.Map;
  mapPaneName: string;
  isActive: boolean;
  className?: string;
  listing: any;
  onListingClicked: (listing: any) => void;
  mapComponentRefreshToken: number;
  config: any;
}

class SearchMapPriceLabelWithOverlay extends Component<SearchMapPriceLabelWithOverlayProps> {
  shouldComponentUpdate(nextProps: SearchMapPriceLabelWithOverlayProps) {
    const currentListing = this.props.listing;
    const nextListing = nextProps.listing;
    const currentId = currentListing.id as { uuid: string } | null;
    const nextId = nextListing.id as { uuid: string } | null;
    const currentAttrs = currentListing.attributes as { price?: any };
    const nextAttrs = nextListing.attributes as { price?: any };
    const isSameListing = currentId?.uuid === nextId?.uuid;
    const hasSamePrice = currentAttrs.price === nextAttrs.price;
    const hasSameActiveStatus = this.props.isActive === nextProps.isActive;
    const hasSameRefreshToken =
      this.props.mapComponentRefreshToken === nextProps.mapComponentRefreshToken;

    return !(isSameListing && hasSamePrice && hasSameActiveStatus && hasSameRefreshToken);
  }

  render() {
    const {
      position,
      map,
      mapPaneName,
      isActive,
      className,
      listing,
      onListingClicked,
      mapComponentRefreshToken,
      config,
    } = this.props;

    return (
      <CustomOverlayView
        position={position}
        map={map}
        mapPaneName={mapPaneName}
        getPixelPositionOffset={getPixelPositionOffset}
      >
        <SearchMapPriceLabel
          isActive={isActive}
          className={className}
          listing={listing}
          onListingClicked={onListingClicked}
          mapComponentRefreshToken={String(mapComponentRefreshToken)}
          config={config}
        />
      </CustomOverlayView>
    );
  }
}

/**
 * GoogleMaps need to use Google specific OverlayView components and therefore we need to
 * reduce flickering / rerendering of these overlays through 'shouldComponentUpdate'
 */

interface SearchMapGroupLabelWithOverlayProps {
  position: google.maps.LatLngLiteral;
  map: google.maps.Map;
  mapPaneName: string;
  isActive: boolean;
  className?: string;
  listings: any[];
  onListingClicked: (listing: any) => void;
  mapComponentRefreshToken: number;
}

class SearchMapGroupLabelWithOverlay extends Component<SearchMapGroupLabelWithOverlayProps> {
  shouldComponentUpdate(nextProps: SearchMapGroupLabelWithOverlayProps) {
    const hasSameAmountOfListings = nextProps.listings.length === this.props.listings.length;
    const hasSameActiveStatus = this.props.isActive === nextProps.isActive;
    const hasSameRefreshToken =
      this.props.mapComponentRefreshToken === nextProps.mapComponentRefreshToken;

    return !(hasSameAmountOfListings && hasSameActiveStatus && hasSameRefreshToken);
  }

  render() {
    const {
      position,
      map,
      mapPaneName,
      isActive,
      className,
      listings,
      onListingClicked,
      mapComponentRefreshToken,
    } = this.props;
    return (
      <CustomOverlayView
        position={position}
        map={map}
        mapPaneName={mapPaneName}
        getPixelPositionOffset={getPixelPositionOffset}
      >
        <SearchMapGroupLabel
          isActive={isActive}
          className={className}
          listings={listings}
          onListingClicked={onListingClicked}
          mapComponentRefreshToken={String(mapComponentRefreshToken)}
        />
      </CustomOverlayView>
    );
  }
}

/**
 * Render price labels or group "markers" based on listings array.
 */
interface PriceLabelsAndGroupsProps {
  map: google.maps.Map;
  listings: any[];
  activeListingId?: { uuid: string } | null;
  infoCardOpen: any;
  onListingClicked: (listing: any) => void;
  mapComponentRefreshToken: number;
  config: any;
}

const PriceLabelsAndGroups = (props: PriceLabelsAndGroupsProps): JSX.Element[] => {
  const {
    map,
    listings,
    activeListingId,
    infoCardOpen,
    onListingClicked,
    mapComponentRefreshToken,
    config,
  } = props;
  const listingArraysInLocations = reducedToArray(groupedByCoordinates(listings));
  const priceLabels = listingArraysInLocations.reverse().map((listingArr) => {
    const isActive = activeListingId
      ? !!listingArr.find((l) => activeListingId.uuid === l.id.uuid)
      : false;
    const classes = classNames(css.labelContainer, LABEL_HANDLE, {
      [css.activeLabel]: isActive,
    });

    // If location contains only one listing, print price label
    if (listingArr.length === 1) {
      const listing = listingArr[0];
      const infoCardOpenIds = Array.isArray(infoCardOpen)
        ? infoCardOpen.map((l) => l.id.uuid)
        : [];

      // if the listing is open, don't print price label
      if (infoCardOpen != null && infoCardOpenIds.includes(listing.id.uuid)) {
        return null;
      }

      // Explicit type change to object literal for Google OverlayViews (geolocation is SDK type)
      const { geolocation } = listing.attributes;
      const latLngLiteral = { lat: geolocation.lat, lng: geolocation.lng };

      return (
        <SearchMapPriceLabelWithOverlay
          key={listing.id.uuid}
          position={latLngLiteral}
          map={map}
          mapPaneName={OVERLAY_MOUSE_TARGET}
          isActive={isActive}
          className={classes}
          listing={listing}
          onListingClicked={onListingClicked}
          mapComponentRefreshToken={mapComponentRefreshToken}
          config={config}
        />
      );
    }

    // Explicit type change to object literal for Google OverlayViews (geolocation is SDK type)
    const firstListing = listingArr[0];
    const geolocation = firstListing.attributes.geolocation;
    const latLngLiteral = { lat: geolocation.lat, lng: geolocation.lng };

    return (
      <SearchMapGroupLabelWithOverlay
        key={listingArr[0].id.uuid}
        position={latLngLiteral}
        map={map}
        mapPaneName={OVERLAY_MOUSE_TARGET}
        isActive={isActive}
        className={classes}
        listings={listingArr}
        onListingClicked={onListingClicked}
        mapComponentRefreshToken={mapComponentRefreshToken}
      />
    );
  });
  return priceLabels.filter((label): label is JSX.Element => label !== null);
};

/**
 * Render info-card overlay if the card is open.
 */
interface InfoCardComponentProps {
  map: google.maps.Map;
  infoCardOpen: any;
  onListingInfoCardClicked: (listing: any) => void;
  createURLToListing: (listing: any) => string;
  mapComponentRefreshToken: number;
  config: any;
}

const InfoCardComponent: React.FC<InfoCardComponentProps> = (props) => {
  const {
    map,
    infoCardOpen,
    onListingInfoCardClicked,
    createURLToListing,
    mapComponentRefreshToken,
    config,
  } = props;
  const listingsArray = Array.isArray(infoCardOpen) ? infoCardOpen : [infoCardOpen];

  if (!infoCardOpen) {
    return null;
  }
  // Explicit type change to object literal for Google OverlayViews (geolocation is SDK type)
  const firstListing = listingsArray[0];
  const geolocation = firstListing.attributes.geolocation;
  const latLngLiteral = { lat: geolocation.lat, lng: geolocation.lng };

  return (
    <CustomOverlayView
      key={listingsArray[0].id.uuid}
      position={latLngLiteral}
      map={map}
      mapPaneName={FLOAT_PANE}
      getPixelPositionOffset={getPixelPositionOffset}
      styles={{ zIndex: 1 }}
    >
      <SearchMapInfoCard
        className={INFO_CARD_HANDLE}
        listings={listingsArray}
        onListingInfoCardClicked={onListingInfoCardClicked}
        createURLToListing={createURLToListing}
        config={config}
      />
    </CustomOverlayView>
  );
};

/**
 * Render GoogleMaps and add price labels, group "markers" and infocard using OverlayView.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.id] - The ID
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {propTypes.latlngBounds} props.bounds - The bounds
 * @param {propTypes.latlng} props.center - The center
 * @param {Object} props.location - The location
 * @param {string} props.location.search - The search query params
 * @param {propTypes.uuid} [props.activeListingId] - The active listing ID
 * @param {Array<propTypes.listing>} [props.listings] - The listings
 * @param {Function} props.onMapMoveEnd - The function to move end
 * @param {Function} props.onMapLoad - The function to load
 * @param {number} [props.zoom] - The zoom
 * @param {string} [props.reusableMapHiddenHandle] - The handle for the reusable map hidden
 * @param {Object} props.config - The configuration
 * @returns {JSX.Element}
 */

interface SearchMapWithGoogleMapsProps {
  id?: string;
  className?: string;
  bounds?: LatLngBounds | null;
  center?: LatLng | null;
  location: {
    search: string;
  };
  activeListingId?: { uuid: string } | null;
  listings?: any[];
  infoCardOpen?: any;
  onMapMoveEnd: (viewportBoundsChanged: boolean, data: any) => void;
  onMapLoad: (map: google.maps.Map) => void;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onListingClicked: (listing: any) => void;
  onListingInfoCardClicked: (listing: any) => void;
  createURLToListing: (listing: any) => string;
  zoom?: number;
  reusableMapHiddenHandle?: string;
  mapComponentRefreshToken: number;
  config: any;
}

interface SearchMapWithGoogleMapsState {
  mapContainer: HTMLDivElement | null;
  isMapReady: boolean;
}

class SearchMapWithGoogleMaps extends Component<
  SearchMapWithGoogleMapsProps,
  SearchMapWithGoogleMapsState
> {
  private map: google.maps.Map | null = null;
  private viewportBounds: LatLngBounds | null = null;
  private idleListener: google.maps.MapsEventListener | null = null;

  constructor(props: SearchMapWithGoogleMapsProps) {
    super(props);
    this.map = null;
    this.viewportBounds = null;
    this.idleListener = null;
    this.state = { mapContainer: null, isMapReady: false };

    this.initializeMap = this.initializeMap.bind(this);
    this.onMount = this.onMount.bind(this);
    this.onIdle = this.onIdle.bind(this);
  }

  componentDidUpdate(prevProps: SearchMapWithGoogleMapsProps) {
    if (!isEqual(prevProps.location, this.props.location)) {
      // If no mapSearch url parameter is given, this is original location search
      const { mapSearch } = parse(this.props.location.search, {
        latlng: ['origin'],
        latlngBounds: ['bounds'],
      });
      if (!mapSearch) {
        this.viewportBounds = null;
      }
    }

    if (this.map) {
      const currentBounds = getMapBounds(this.map);

      // Do not call fitMapToBounds if bounds are the same.
      // Our bounds are viewport bounds, and fitBounds will try to add margins around those bounds
      // that would result to zoom-loop (bound change -> fitmap -> bounds change -> ...)
      if (!isEqual(this.props.bounds, currentBounds) && !this.viewportBounds) {
        fitMapToBounds(this.map, this.props.bounds, { padding: 0 });
      }

      if (prevProps.infoCardOpen !== this.props.infoCardOpen) {
        this.map.setOptions({ disableDoubleClickZoom: !!this.props.infoCardOpen });
      }
    }

    if (!this.map && this.state.mapContainer) {
      this.initializeMap();

      /* Notify parent component that the map is loaded */
      this.props.onMapLoad(this.map!);
    } else if (prevProps.mapComponentRefreshToken !== this.props.mapComponentRefreshToken) {
      /* Notify parent component that the map is loaded */
      this.props.onMapLoad(this.map!);
    }
  }

  componentWillUnmount() {
    if (this.idleListener) {
      this.idleListener.remove();
    }
  }

  initializeMap() {
    const { offsetHeight, offsetWidth } = this.state.mapContainer!;
    const hasDimensions = offsetHeight > 0 && offsetWidth > 0;

    if (hasDimensions) {
      const { bounds, center, zoom = 11 } = this.props;
      const maps = window.google!.maps;
      const controlPosition = maps.ControlPosition.LEFT_TOP;
      const zoomOutToShowEarth = { zoom: 1, center: { lat: 0, lng: 0 } };
      const defaultCenter = center ? { lat: center.lat, lng: center.lng } : undefined;
      const zoomAndCenter = !bounds && !center ? zoomOutToShowEarth : { zoom, center: defaultCenter };

      const mapConfig = {
        // Disable all controls except zoom
        // https://developers.google.com/maps/documentation/javascript/reference/map#MapOptions
        mapTypeControl: false,
        scrollwheel: false,
        fullscreenControl: false,
        clickableIcons: false,
        streetViewControl: false,

        cameraControlOptions: {
          position: controlPosition,
        },

        // Add default viewport (the whole world)
        ...zoomAndCenter,
      } as google.maps.MapOptions;

      this.map = new maps.Map(this.state.mapContainer!, mapConfig);
      this.idleListener = maps.event.addListener(this.map, 'idle', this.onIdle);
      this.setState({
        isMapReady: true,
      });
    }
  }

  onMount(element: HTMLDivElement | null) {
    this.setState({ mapContainer: element });
  }

  onIdle() {
    if (this.map) {
      // If reusableMapHiddenHandle is given and parent element has that class,
      // we don't listen moveend events.
      // This fixes mobile Chrome bug that sends map events to invisible map components.
      const isHiddenByReusableMap =
        this.props.reusableMapHiddenHandle &&
        this.state.mapContainer &&
        this.state.mapContainer.parentElement &&
        this.state.mapContainer.parentElement.classList.contains(
          this.props.reusableMapHiddenHandle
        );
      if (!isHiddenByReusableMap) {
        const viewportMapBounds = getMapBounds(this.map);
        const viewportMapCenter = getMapCenter(this.map);
        const viewportBounds = viewportMapBounds
          ? sdkBoundsToFixedCoordinates(viewportMapBounds, BOUNDS_FIXED_PRECISION)
          : null;

        // ViewportBounds from (previous) rendering differ from viewportBounds currently set to map
        // I.e. user has changed the map somehow: moved, panned, zoomed, resized
        const viewportBoundsChanged =
          this.viewportBounds &&
          viewportBounds &&
          !hasSameSDKBounds(this.viewportBounds, viewportBounds);

        this.props.onMapMoveEnd(!!viewportBoundsChanged, {
          viewportBounds,
          viewportMapCenter,
        });
        this.viewportBounds = viewportBounds;
      }
    }
  }

  render() {
    const {
      id = 'searchMap',
      className,
      listings = [],
      activeListingId,
      infoCardOpen,
      onListingClicked,
      mapComponentRefreshToken,
      onListingInfoCardClicked,
      createURLToListing,
      config,
    } = this.props;
    return (
      <div
        id={id}
        ref={this.onMount}
        className={classNames(className, css.fullArea)}
        onClick={this.props.onClick}
      >
        {this.map
          ? PriceLabelsAndGroups({
              map: this.map,
              listings,
              activeListingId,
              infoCardOpen,
              onListingClicked,
              mapComponentRefreshToken,
              config,
            })
          : null}
        {this.map ? (
          <InfoCardComponent
            map={this.map}
            infoCardOpen={infoCardOpen}
            onListingInfoCardClicked={onListingInfoCardClicked}
            createURLToListing={createURLToListing}
            mapComponentRefreshToken={mapComponentRefreshToken}
            config={config}
          />
        ) : null}
      </div>
    );
  }
}

export default SearchMapWithGoogleMaps;
