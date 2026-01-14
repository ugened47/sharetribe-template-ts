import React, { Component as ReactComponent } from 'react';
import throttle from 'lodash/throttle';

interface Viewport {
  width: number;
  height: number;
}

interface Dimensions {
  width: number;
  height: number;
}

interface WithViewportProps {
  viewport: Viewport;
}

interface WithDimensionsProps {
  dimensions: Dimensions;
}

interface LazyLoadOptions {
  maxWidth?: number;
  maxHeight?: number;
  loadAfterInitialRendering?: number;
}

interface LazyLoadWithDimensionsProps {
  dimensions: Dimensions;
}

/**
 * A higher order component (HOC) that provides the current viewport
 * dimensions to the wrapped component as a `viewport` prop that has
 * the shape `{ width: 600, height: 400}`.
 */
export const withViewport = <P extends object>(
  Component: React.ComponentType<P & WithViewportProps>
): React.ComponentType<Omit<P, keyof WithViewportProps>> => {
  // The resize event is flooded when the browser is resized. We'll
  // use a small timeout to throttle changing the viewport since it
  // will trigger rerendering.
  const WAIT_MS = 100;

  class WithViewportComponent extends ReactComponent<Omit<P, keyof WithViewportProps>> {
    state: Viewport = { width: 0, height: 0 };

    componentDidMount() {
      this.setViewportThrottled();
      window.addEventListener('resize', this.handleWindowResize);
      window.addEventListener('orientationchange', this.handleWindowResize);
    }

    componentWillUnmount() {
      window.removeEventListener('resize', this.handleWindowResize);
      window.removeEventListener('orientationchange', this.handleWindowResize);
    }

    handleWindowResize = () => {
      this.setViewport();
    };

    setViewport = () => {
      this.setState({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    setViewportThrottled = throttle(() => {
      this.setViewport();
    }, WAIT_MS);

    render() {
      const viewport = this.state;
      const props = { ...this.props, viewport } as P & WithViewportProps;
      return <Component {...props} />;
    }
  }

  (WithViewportComponent as any).displayName = `withViewport(${Component.displayName || Component.name})`;

  return WithViewportComponent;
};

/**
 * A higher order component (HOC) that provides dimensions to the wrapped component as a
 * `dimensions` prop that has the shape `{ width: 600, height: 400}`.
 *
 * @param Component to be wrapped by this HOC
 * @param options pass in options like maxWidth and maxHeight.
 *
 * @return HOC component which knows its dimensions
 */
export const withDimensions = <P extends object>(
  Component: React.ComponentType<P & WithDimensionsProps>,
  options: LazyLoadOptions = {}
): React.ComponentType<Omit<P, keyof WithDimensionsProps>> => {
  // The resize event is flooded when the browser is resized. We'll
  // use a small timeout to throttle changing the viewport since it
  // will trigger rerendering.
  const THROTTLE_WAIT_MS = 200;
  // First render default wait after mounting (small wait for styled paint)
  const RENDER_WAIT_MS = 100;

  class WithDimensionsComponent extends ReactComponent<Omit<P, keyof WithDimensionsProps>> {
    element: HTMLDivElement | null = null;
    defaultRenderTimeout: number | null = null;

    state: Dimensions = { width: 0, height: 0 };

    componentDidMount() {
      window.addEventListener('resize', this.handleWindowResizeThrottled);
      window.addEventListener('orientationchange', this.handleWindowResizeThrottled);

      this.defaultRenderTimeout = window.setTimeout(() => {
        this.setDimensions();
      }, RENDER_WAIT_MS);
    }

    componentWillUnmount() {
      window.removeEventListener('resize', this.handleWindowResizeThrottled);
      window.removeEventListener('orientationchange', this.handleWindowResizeThrottled);
      if (this.defaultRenderTimeout) {
        window.clearTimeout(this.defaultRenderTimeout);
      }
    }

    handleWindowResize = () => {
      window.requestAnimationFrame(() => {
        this.setDimensions();
      });
    };

    handleWindowResizeThrottled = throttle(() => {
      this.handleWindowResize();
    }, THROTTLE_WAIT_MS);

    setDimensions = () => {
      this.setState(() => {
        const { clientWidth, clientHeight } = this.element || { clientWidth: 0, clientHeight: 0 };
        return { width: clientWidth, height: clientHeight };
      });
    };

    render() {
      // Dimensions from state (i.e. dimension after previous resize)
      // These are needed for component rerenders
      const { width, height } = this.state;

      // Current dimensions from element reference
      const { clientWidth, clientHeight } = this.element || { clientWidth: 0, clientHeight: 0 };
      const hasDimensions =
        (width !== 0 && height !== 0) || (clientWidth !== 0 && clientHeight !== 0);

      // clientWidth and clientHeight
      const currentDimensions: Dimensions =
        clientWidth !== 0 && clientHeight !== 0
          ? { width: clientWidth, height: clientHeight }
          : width !== 0 && height !== 0
          ? { width, height }
          : { width: 0, height: 0 };

      const props = { ...this.props, dimensions: currentDimensions } as P & WithDimensionsProps;

      // lazyLoadWithDimensions HOC needs to take all given space
      // unless max dimensions are provided through options.
      const { maxWidth, maxHeight } = options;
      const maxWidthMaybe = maxWidth ? { maxWidth } : {};
      const maxHeightMaybe = maxHeight ? { maxHeight } : {};
      const style: React.CSSProperties =
        maxWidth || maxHeight
          ? { width: '100%', height: '100%', ...maxWidthMaybe, ...maxHeightMaybe }
          : { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 };

      return (
        <div
          ref={element => {
            this.element = element;
          }}
          style={style}
        >
          {hasDimensions ? <Component {...props} /> : null}
        </div>
      );
    }
  }

  (WithDimensionsComponent as any).displayName = `withDimensions(${Component.displayName ||
    Component.name})`;

  return WithDimensionsComponent;
};

/**
 * A higher order component (HOC) that lazy loads the current element and provides
 * dimensions to the wrapped component as a `dimensions` prop that has
 * the shape `{ width: 600, height: 400}`.
 *
 * @param Component to be wrapped by this HOC
 * @param options pass in options like maxWidth and maxHeight. To load component after
 * initial rendering has passed or after user has interacted with the window (e.g. scrolled),
 * use`loadAfterInitialRendering: 1500` (value should be milliseconds).
 *
 * @return HOC component which knows its dimensions
 */
export const lazyLoadWithDimensions = <P extends object>(
  Component: React.ComponentType<P & WithDimensionsProps>,
  options: LazyLoadOptions = {}
): React.ComponentType<Omit<P, keyof WithDimensionsProps>> => {
  // The resize event is flooded when the browser is resized. We'll
  // use a small timeout to throttle changing the viewport since it
  // will trigger rerendering.
  const THROTTLE_WAIT_MS = 200;
  // First render default wait after mounting (small wait for styled paint)
  const RENDER_WAIT_MS = 100;

  // Scrolling and other events that affect to viewport location have this safety margin
  // for lazy loading
  const NEAR_VIEWPORT_MARGIN = 50;

  class LazyLoadWithDimensionsComponent extends ReactComponent<Omit<P, keyof WithDimensionsProps>> {
    element: HTMLDivElement | null = null;
    defaultRenderTimeout: number | null = null;
    afterRenderTimeout: number | null = null;

    state: Dimensions = { width: 0, height: 0 };

    componentDidMount() {
      window.addEventListener('scroll', this.handleWindowResizeThrottled);
      window.addEventListener('resize', this.handleWindowResizeThrottled);
      window.addEventListener('orientationchange', this.handleWindowResizeThrottled);

      this.defaultRenderTimeout = window.setTimeout(() => {
        if (this.isElementNearViewport(0)) {
          this.setDimensions();
        } else {
          const loadAfterInitialRendering = options.loadAfterInitialRendering;
          if (typeof loadAfterInitialRendering === 'number') {
            this.afterRenderTimeout = window.setTimeout(() => {
              window.requestAnimationFrame(() => {
                this.setDimensions();
              });
            }, loadAfterInitialRendering);
          }
        }
      }, RENDER_WAIT_MS);
    }

    componentWillUnmount() {
      window.removeEventListener('scroll', this.handleWindowResizeThrottled);
      window.removeEventListener('resize', this.handleWindowResizeThrottled);
      window.removeEventListener('orientationchange', this.handleWindowResizeThrottled);
      if (this.defaultRenderTimeout) {
        window.clearTimeout(this.defaultRenderTimeout);
      }
      if (this.afterRenderTimeout) {
        window.clearTimeout(this.afterRenderTimeout);
      }
    }

    handleWindowResize = () => {
      const shouldLoadToImproveScrolling = typeof options.loadAfterInitialRendering === 'number';
      if (this.isElementNearViewport(NEAR_VIEWPORT_MARGIN) || shouldLoadToImproveScrolling) {
        window.requestAnimationFrame(() => {
          this.setDimensions();
        });
      }
    };

    handleWindowResizeThrottled = throttle(() => {
      this.handleWindowResize();
    }, THROTTLE_WAIT_MS);

    setDimensions = () => {
      this.setState(() => {
        const { clientWidth, clientHeight } = this.element || { clientWidth: 0, clientHeight: 0 };
        return { width: clientWidth, height: clientHeight };
      });
    };

    isElementNearViewport = (safetyBoundary: number): boolean => {
      if (this.element) {
        const rect = this.element.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

        return (
          (rect.top >= 0 && rect.top <= viewportHeight + safetyBoundary) ||
          (rect.bottom >= -1 * safetyBoundary && rect.bottom <= viewportHeight)
        );
      }
      return false;
    };

    render() {
      const dimensions = this.state;
      const { width, height } = dimensions;
      const props = { ...this.props, dimensions } as P & WithDimensionsProps;

      // lazyLoadWithDimensions HOC needs to take all given space
      // unless max dimensions are provided through options.
      const { maxWidth, maxHeight } = options;
      const maxWidthMaybe = maxWidth ? { maxWidth } : {};
      const maxHeightMaybe = maxHeight ? { maxHeight } : {};
      const style: React.CSSProperties =
        maxWidth || maxHeight
          ? { width: '100%', height: '100%', ...maxWidthMaybe, ...maxHeightMaybe }
          : { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 };

      return (
        <div
          ref={element => {
            this.element = element;
          }}
          style={style}
        >
          {width !== 0 && height !== 0 ? <Component {...props} /> : null}
        </div>
      );
    }
  }

  (LazyLoadWithDimensionsComponent as any).displayName = `lazyLoadWithDimensions(${Component.displayName ||
    Component.name})`;

  return LazyLoadWithDimensionsComponent;
};
