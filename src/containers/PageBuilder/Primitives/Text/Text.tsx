import React from 'react';
import classNames from 'classnames';

import css from './Text.module.css';

/**
 * Text element (e.g. <span>)
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {ReactNode} props.children
 * @param {string?} props.as tag/element to be used. Default is 'span'.
 * @returns {JSX.Element} <p> element
 */
interface TextProps extends React.HTMLAttributes<HTMLElement> {
  className?: string;
  rootClassName?: string;
  as?: keyof JSX.IntrinsicElements;
  children?: React.ReactNode;
}

export const Text = React.forwardRef<HTMLElement, TextProps>((props, ref) => {
  const { className, rootClassName, as, children, ...otherProps } = props;
  const Tag = as || 'span';
  const classes = classNames(rootClassName || css.span, className);

  // Filter to only safe props that work with both HTML and SVG elements
  const { id, style, title, lang, dir } = otherProps;
  const safeProps = { id, style, title, lang, dir };

  return <Tag className={classes} {...safeProps}>{children}</Tag>;
});

Text.displayName = 'Text';
