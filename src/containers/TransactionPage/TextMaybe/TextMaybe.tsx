import React from 'react';
import classNames from 'classnames';

import { richText } from '../../../util/richText';

import { Heading } from '../../../components';

import css from './TextMaybe.module.css';

const MIN_LENGTH_FOR_LONG_WORDS = 20;

// Functional component as a helper to build ActivityFeed section
interface TextMaybeProps {
  className?: string;
  rootClassName?: string;
  headingClassName?: string;
  heading?: string;
  text?: string;
  showText?: boolean;
  isOwn?: boolean;
}

const TextMaybe: React.FC<TextMaybeProps> = props => {
  const { className, rootClassName, headingClassName, heading, text, showText, isOwn } = props;
  const classes = classNames(rootClassName || css.fieldContainer, className);
  const fieldMsgClasses = isOwn ? css.ownMessage : css.message;
  const fieldMsgLinkClassMaybe = isOwn ? { linkClass: css.ownMessageContentLink } : {};

  if (showText && text) {
    const textMessage = richText(text, {
      linkify: true,
      ...fieldMsgLinkClassMaybe,
      longWordMinLength: MIN_LENGTH_FOR_LONG_WORDS,
      longWordClass: css.longWord,
    }) as React.ReactNode;

    return (
      <div className={classes}>
        {heading ? (
          <Heading as="h3" rootClassName={headingClassName || css.fieldLabel}>
            {heading}
          </Heading>
        ) : null}
        <p className={fieldMsgClasses}>{textMessage}</p>
      </div>
    );
  }
  return null;
};

export default TextMaybe;
