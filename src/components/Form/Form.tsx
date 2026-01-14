import React, { ReactNode, FormHTMLAttributes } from 'react';

import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { findRouteByRouteName } from '../../util/routes';

interface PlainFormProps extends FormHTMLAttributes<HTMLFormElement> {
  children?: ReactNode;
  contentRef?: React.RefObject<HTMLFormElement>;
}

const PlainForm = (props: PlainFormProps) => {
  const { children, contentRef, ...restProps } = props;

  const formProps: FormHTMLAttributes<HTMLFormElement> = {
    // These are mainly default values for the server
    // rendering. Otherwise the form would submit potentially
    // sensitive data with the default GET method until the client
    // side code is loaded.
    method: 'post',
    action: '/',

    ...restProps,
  };

  return <form {...formProps} ref={contentRef}>{children}</form>;
};

interface FormWithPagePreloadProps extends PlainFormProps {
  enforcePagePreloadFor: string;
}

const FormWithPagePreload = (props: FormWithPagePreloadProps) => {
  const routeConfiguration = useRouteConfiguration();
  const { enforcePagePreloadFor, ...restProps } = props;

  const onOverFormFn = (enforcePreloadOfPage: string) => () => {
    // Enforce preloading of given page (loadable component)
    const { component: Page } = findRouteByRouteName(enforcePreloadOfPage, routeConfiguration as any);
    // Loadable Component has a "preload" function.
    if (Page && Page.preload) {
      Page.preload();
    }
  };

  const onOverForm = onOverFormFn(enforcePagePreloadFor);
  const onOverFormProps = {
    onMouseOver: onOverForm,
    onTouchStart: onOverForm,
  };

  return <PlainForm {...restProps} {...onOverFormProps} />;
};

/**
 * This component returns a clickable logo.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.enforcePagePreloadFor Name of a route
 * @param {ReactNode} props.children
 * @param {Function} props.contentRef
 * @returns {JSX.Element} linked logo component
 */
interface FormProps extends PlainFormProps {
  enforcePagePreloadFor?: string;
}

const Form = (props: FormProps) => {
  const { enforcePagePreloadFor, ...restProps } = props;
  return enforcePagePreloadFor ? (
    <FormWithPagePreload enforcePagePreloadFor={enforcePagePreloadFor} {...restProps} />
  ) : (
    <PlainForm {...restProps} />
  );
};

export default Form;
