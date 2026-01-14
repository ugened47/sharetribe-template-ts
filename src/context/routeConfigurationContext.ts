import React, { createContext, useContext } from 'react';
import type { Route } from '../routing/routeConfiguration';

export const RouteConfigurationContext = createContext<Route[] | undefined>(undefined);

export const RouteConfigurationProvider = RouteConfigurationContext.Provider;

export const useRouteConfiguration = (): Route[] | undefined => {
  return useContext(RouteConfigurationContext);
};
