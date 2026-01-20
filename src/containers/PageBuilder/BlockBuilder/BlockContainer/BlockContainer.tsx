import React from 'react';
import classNames from 'classnames';

import css from './BlockContainer.module.css';

/**
 * This element can be used to wrap some common styles and features,
 * if there are multiple blockTypes.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.as tag/element name. Defaults to 'div'.
 * @returns {JSX.Element} containing wrapper that can be used inside Block components.
 */
interface BlockContainerProps extends React.HTMLAttributes<HTMLElement> {
  className?: string;
  rootClassName?: string;
  as?: keyof JSX.IntrinsicElements;
  children?: React.ReactNode;
}

const BlockContainer: React.FC<BlockContainerProps> = props => {
  const { className, rootClassName, as, children } = props;
  const Tag = (as || 'div') as keyof JSX.IntrinsicElements;
  const classes = classNames(rootClassName || css.root, className);

  // Note: we filter to only pass safe props
  const safeProps: { className?: string; children?: React.ReactNode } = { className: classes };
  if (children) {
    safeProps.children = children;
  }

  return <Tag {...safeProps} />;
};

export default BlockContainer;
