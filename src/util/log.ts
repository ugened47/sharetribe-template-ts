/**
 * Error logging
 *
 * Can be used to log errors to console or and eternal
 * error logging system, like Sentry for example.
 *
 */

import * as Sentry from '@sentry/browser';
import appSettings from '../config/settings';

interface APIError {
  status: number;
  code: string;
  meta: {
    stripeMessage?: string;
    [key: string]: any;
  };
}

interface ErrorData {
  [key: string]: any;
}

const ingoreErrorsMap: Record<string, boolean> = {
  ['ResizeObserver loop limit exceeded']: true, // Some exotic browsers seems to emit these.
  ['Error reading']: true, // Ignore file reader errors (ImageFromFile)
  ['AxiosError: Network Error']: true,
};

const pickSelectedErrors = (ignored: string[], entry: [string, boolean]): string[] => {
  const [key, value] = entry;
  return value === true ? [...ignored, key] : ignored;
};

/**
 * Set up error handling. If a Sentry DSN is
 * provided a Sentry client will be installed.
 */
export const setup = (): void => {
  if (appSettings.sentryDsn) {
    const ignoreErrors = Object.entries(ingoreErrorsMap).reduce(pickSelectedErrors, []);

    // Configures the Sentry client. Adds a handler for
    // any uncaught exception.
    Sentry.init({
      dsn: appSettings.sentryDsn,
      environment: appSettings.env,
      ignoreErrors,
    });
  }
};

/**
 * Set user ID for the logger so that it
 * can be attached to Sentry issues.
 *
 * @param {String} userId ID of current user
 */
export const setUserId = (userId: string): void => {
  Sentry.setUser({ id: userId });
};

/**
 * Clears the user ID.
 */

export const clearUserId = (): void => {
  Sentry.setUser(null);
};

const printAPIErrorsAsConsoleTable = (apiErrors: APIError[]): void => {
  if (apiErrors != null && apiErrors.length > 0 && typeof console.table === 'function') {
    console.log('Errors returned by Marketplace API call:');
    console.table(apiErrors.map(err => ({ status: err.status, code: err.code, ...err.meta })));
  }
};

interface ErrorResponse {
  data?: {
    errors?: APIError[];
  };
}

const responseAPIErrors = (error: ErrorResponse): APIError[] => {
  return error && error.data && error.data.errors ? error.data.errors : [];
};

// Type guard to check if error is ErrorResponse
const isErrorWithResponse = (err: Error): err is Error & { data: { errors: APIError[] } } =>
  'data' in err && err.data !== null && typeof err.data === 'object' && 'errors' in err.data;

const responseApiErrorInfo = (err: ErrorResponse): Array<{ status: number; code: string; meta: any }> =>
  responseAPIErrors(err).map(e => ({
    status: e.status,
    code: e.code,
    meta: e.meta,
  }));

/**
 * Logs an exception. If Sentry is configured
 * sends the error information there. Otherwise
 * prints the error to the console.
 *
 * @param {Error} e Error that occurred
 * @param {String} code Error code
 * @param {Object} data Additional data to be sent to Sentry
 */
export const error = (e: Error, code: string, data?: ErrorData): void => {
  // Check if error is an ErrorResponse before extracting API errors
  const apiErrors = isErrorWithResponse(e) ? responseApiErrorInfo(e) : [];
  if (appSettings.sentryDsn) {
    const extra: ErrorData = { ...data, apiErrorData: apiErrors };

    Sentry.withScope(scope => {
      scope.setTag('code', code);
      Object.keys(extra).forEach(key => {
        scope.setExtra(key, extra[key]);
      });
      Sentry.captureException(e);
    });

    printAPIErrorsAsConsoleTable(apiErrors);
  } else {
    console.error(e);
    console.error('Error code:', code, 'data:', data);
    printAPIErrorsAsConsoleTable(apiErrors);
  }
};

const setCause = (error: Error, cause: Error): void => {
  const seenErrors = new WeakSet<Error>();

  const setCauseIfNoExistingCause = (error: Error, cause: Error): void => {
    if (seenErrors.has(error)) {
      return;
    }
    if (error.cause) {
      seenErrors.add(error);
      return setCauseIfNoExistingCause(error.cause as Error, cause);
    }
    (error as any).cause = cause;
  };

  setCauseIfNoExistingCause(error, cause);
};

export const onRecoverableError = (errorParam: unknown, errorInfo?: { componentStack?: string }): void => {
  let data: ErrorData = {};

  const e = errorParam instanceof Error ? errorParam : new Error(String(errorParam));
  const componentStack = errorInfo?.componentStack;

  if (componentStack) {
    // Generating this synthetic error allows monitoring services to apply sourcemaps
    // to unminify the stacktrace and make it readable.
    const errorBoundaryError = new Error(e.message);
    errorBoundaryError.name = `React ErrorBoundary ${errorBoundaryError.name}`;
    errorBoundaryError.stack = componentStack;

    // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause
    setCause(e, errorBoundaryError);

    data.componentStack = componentStack;
  }

  // Replace with your error monitoring service.
  { const errorFn = error; errorFn(e as any, 'recoverable-error', data); };
};
