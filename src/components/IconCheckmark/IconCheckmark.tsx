import React, { SVGProps } from 'react';
import classNames from 'classnames';

import css from './IconCheckMark.module.css';

type Size = 'small' | 'big';

/**
 * Checkmark icon.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own root class
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {Size} props.size
 * @returns {JSX.Element} SVG icon
 */
interface IconCheckmarkProps extends SVGProps<SVGSVGElement> {
  rootClassName?: string;
  className?: string;
  size?: Size;
}

const IconCheckmark = (props: IconCheckmarkProps) => {
  const { rootClassName, className, size = 'big' } = props;
  const classes = classNames(rootClassName || css.root, className);
  if (size === 'small') {
    return (
      <svg className={classes} width="16" height="12" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M14 2l-8 8-4-4"
          strokeWidth="2.5"
          fill="none"
          fillRule="evenodd"
          strokeLinecap="round"
          strokeLinejoin="round"
          role="none"
        />
      </svg>
    );
  } else if (size === 'big') {
    return (
      <svg className={classes} strokeWidth="2" xmlns="http://www.w3.org/2000/svg" role="none">
        <path d="M22.6 1.2c-.4-.3-1-.2-1.3.2L7.8 19l-5.2-5c-.4-.4-1-.4-1.3 0-.4.3-.4.8 0 1l6 5.6.6.2s.2 0 .4-.4l14.3-18c.3-.5.2-1-.2-1" />
      </svg>
    );
  }
  return null;
};

export default IconCheckmark;
