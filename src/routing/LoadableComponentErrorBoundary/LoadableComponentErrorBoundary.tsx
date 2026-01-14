import React, { Component, ErrorInfo, ReactNode } from 'react';

import appSettings from '../../config/settings';

import { LoadableComponentErrorBoundaryPage } from './LoadableComponentErrorBoundaryPage';

interface LoadableComponentErrorBoundaryState {
  error: Error | null;
}

interface LoadableComponentErrorBoundaryProps {
  children: ReactNode;
}

// Use ErrorBoyndary to catch ChunkLoadError
// https://reactjs.org/docs/error-boundaries.html
class LoadableComponentErrorBoundary extends Component<LoadableComponentErrorBoundaryProps, LoadableComponentErrorBoundaryState> {
  constructor(props: LoadableComponentErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): LoadableComponentErrorBoundaryState {
    // Update state so the next render will show the fallback UI.
    return { error };
  }

  render(): ReactNode {
    if (this.state.error && this.state.error.name === 'ChunkLoadError') {
      return <LoadableComponentErrorBoundaryPage />;
    }

    return this.props.children;
  }
}

// LoadableComponentErrorBoundary helps in situations
// where production build changes in the server and
// long-living client app tries to fetch code chunks that don't exist anymore.
// Note: in development mode with Hot Module Reloading (HMR) in use, this causes error loops.
const UseLoadableErrorBoundaryOnlyInProdutionMode = (props: LoadableComponentErrorBoundaryProps): JSX.Element => {
  const { children } = props;
  return appSettings.dev ? (
    <>{children}</>
  ) : (
    <LoadableComponentErrorBoundary>{children}</LoadableComponentErrorBoundary>
  );
};

export default UseLoadableErrorBoundaryOnlyInProdutionMode;
