import React from 'react';
import classNames from 'classnames';

import css from './Code.module.css';

interface PrimitiveProps extends React.HTMLAttributes<HTMLElement> {
  className?: string;
  rootClassName?: string;
  children?: React.ReactNode;
}

/**
 * HTML element <code> represents an inline code.
 * It is marked in markdown with single backticks: some `inline code`
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {ReactNode} props.children
 * @returns {JSX.Element} 'code' type of component
 */
export const Code = React.forwardRef<HTMLElement, PrimitiveProps>((props, ref) => {
  const { className, rootClassName, ...otherProps } = props;
  const classes = classNames(rootClassName || css.code, className);

  return <code className={classes} {...otherProps} ref={ref as any} />;
});
Code.displayName = 'Code';

/**
 * HTML element <pre> represents a preformatted text.
 * Codeblock in markdown is rendered with <pre> tag.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {ReactNode} props.children
 * @returns {JSX.Element} CodeBlock type of component rendered with 'pre' element
 */
export const CodeBlock = React.forwardRef<HTMLPreElement, PrimitiveProps>((props, ref) => {
  const { className, rootClassName, ...otherProps } = props;
  const classes = classNames(rootClassName || css.codeBlock, className);

  return <pre className={classes} {...otherProps} ref={ref} />;
});
CodeBlock.displayName = 'CodeBlock';
