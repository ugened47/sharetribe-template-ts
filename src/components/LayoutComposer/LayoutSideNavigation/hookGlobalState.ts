import { useEffect, useState } from 'react';

// Global state is useful in situations, where UI state needs to be tracked navigation history.
// Alternatively, Redux could be used too, but it's unnecessarily heavy to use for
// a single component to track it's internal UI state (e.g. "scroll position").
// If more than one component is needing certain info, the recommendation is to use Redux.
//
// This piece of code is taken from Daishi Kato's blog:
// https://blog.axlight.com/posts/steps-to-develop-global-state-for-react/

export const createGlobalState = <T extends Record<string, any>>(initialState: T) => {
  let globalState: T = initialState;
  const listeners = Object.fromEntries(
    Object.keys(initialState).map(key => [key, new Set<() => void>()])
  ) as Record<keyof T, Set<() => void>>;

  const setGlobalState = <K extends keyof T>(key: K, nextValue: T[K]) => {
    globalState = { ...globalState, [key]: nextValue };
    (listeners[key] as Set<() => void>).forEach(listener => listener());
  };

  const useGlobalState = <K extends keyof T>(key: K): [T[K], (nextValue: T[K]) => void] => {
    const [state, setState] = useState(globalState[key]);
    useEffect(() => {
      const listener = () => {
        setState(globalState[key]);
      };
      (listeners[key] as Set<() => void>).add(listener);
      listener(); // in case it's already changed
      return () => {
        (listeners[key] as Set<() => void>).delete(listener);
      }; // cleanup
    }, [key]);
    return [state, (nextValue: T[K]) => setGlobalState(key, nextValue)];
  };

  return {
    setGlobalState,
    useGlobalState,
  };
};
