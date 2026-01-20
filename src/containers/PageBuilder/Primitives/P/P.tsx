import React from 'react';
import classNames from 'classnames';

import css from './P.module.css';

/**
 * Paragraph <p>
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {ReactNode} props.children
 * @returns {JSX.Element} <p> element
 */
interface PProps extends React.HTMLAttributes<HTMLParagraphElement> {
  className?: string;
  rootClassName?: string;
  children?: React.ReactNode;
}

export const P = React.forwardRef<HTMLParagraphElement, PProps>((props, ref) => {
  const { className, rootClassName, ...otherProps } = props;
  const classes = classNames(rootClassName || css.p, className);

  return <p className={classes} {...otherProps} ref={ref} />;
});

P.displayName = 'P';
