import React, { Component, ReactNode, KeyboardEvent } from 'react';
import classNames from 'classnames';

import css from './OutsideClickHandler.module.css';

interface OutsideClickHandlerProps {
  rootClassName?: string;
  className?: string;
  onOutsideClick: () => void;
  children: ReactNode;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * A component that handles outside clicks.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.rootClassName] - Custom class that overrides the default class for the root element
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {Function} props.onOutsideClick - The function to handle the outside click
 * @param {ReactNode} props.children - The children to render
 * @returns {JSX.Element}
 */
export default class OutsideClickHandler extends Component<OutsideClickHandlerProps> {
  node: HTMLDivElement | null = null;

  handleClick = (event: Event) => {
    if (!this.node || !this.node.contains(event.target as Node)) {
      this.props.onOutsideClick();
    }
  };

  componentDidMount(): void {
    document.addEventListener('mousedown', this.handleClick, false);
  }

  componentWillUnmount(): void {
    document.removeEventListener('mousedown', this.handleClick, false);
  }

  render(): ReactNode {
    const { rootClassName, className, children, onKeyDown } = this.props;
    const classes = classNames(rootClassName || css.root, className);

    return (
      <div
        className={classes}
        ref={node => {
          this.node = node;
        }}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    );
  }
}
