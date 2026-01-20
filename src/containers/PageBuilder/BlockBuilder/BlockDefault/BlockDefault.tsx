import React from 'react';
import classNames from 'classnames';

import Field, { hasDataInFields } from '../../Field';
import type { FieldComponentConfig } from '../../Field';
import BlockContainer from '../BlockContainer';

import css from './BlockDefault.module.css';

type Alignment = 'left' | 'center' | 'right';

interface FieldOptions {
  fieldComponents?: Record<string, FieldComponentConfig>;
}

interface FieldMediaProps {
  className?: string;
  media?: any;
  sizes?: string;
  options?: FieldOptions;
}

const FieldMedia: React.FC<FieldMediaProps> = props => {
  const { className, media, sizes, options } = props;
  const hasMediaField = hasDataInFields([media], options);
  return hasMediaField ? (
    <div className={classNames(className, css.media)}>
      <Field data={media} sizes={sizes} options={options} />
    </div>
  ) : null;
};

interface BlockDefaultProps {
  blockId?: string;
  blockName?: string;
  blockType?: 'defaultBlock';
  className?: string;
  rootClassName?: string;
  mediaClassName?: string;
  textClassName?: string;
  ctaButtonClass?: string;
  title?: any;
  text?: any;
  callToAction?: any;
  media?: any;
  responsiveImageSizes?: string;
  options?: FieldOptions;
  alignment?: Alignment;
}

/**
 * This returns a component that can render 'defaultBlock' config.
 *
 * @component
 * @param {Object} props
 * @param {string?} props.blockId id from the block config
 * @param {string} props.blockName name from the block config (not used)
 * @param {'defaultBlock'} props.blockType blockType is set to 'defaultBlock'
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.className add more styles in addition to components own css.root
 * @param {string?} props.mediaClassName add styles for the block's attached media field
 * @param {string?} props.textClassName add styles for the block's attached text field
 * @param {string?} props.ctaButtonClass add styles for the block's attached CTA field
 * @param {Object?} props.title heading config for the block
 * @param {Object?} props.text content config for the block (can be markdown)
 * @param {Object?} props.callToAction call to action button (e.g. internal link config)
 * @param {string?} props.responsiveImageSizes
 * @param {Object} props.options extra options for the block component (e.g. custom fieldComponents)
 * @param {Object<string,FieldComponentConfig>?} props.options.fieldComponents Custom fieldComponents
 * @returns {JSX.Element} component that renders block type: 'defaultBlock'
 */
const BlockDefault: React.FC<BlockDefaultProps> = props => {
  const {
    blockId,
    className,
    rootClassName,
    mediaClassName,
    textClassName,
    ctaButtonClass,
    title,
    text,
    callToAction,
    media,
    responsiveImageSizes,
    options,
    alignment,
  } = props;
  const classes = classNames(rootClassName || css.root, className);
  const hasTextComponentFields = hasDataInFields([title, text, callToAction], options);

  const alignmentClasses: Record<Alignment, string> = {
    left: css.alignLeft,
    center: css.alignCenter,
    right: css.alignRight,
  };

  const alignmentClass = alignment ? alignmentClasses[alignment] : undefined;

  return (
    <BlockContainer id={blockId} className={classes}>
      <FieldMedia
        media={media}
        sizes={responsiveImageSizes}
        className={mediaClassName}
        options={options}
      />
      {hasTextComponentFields ? (
        <div className={classNames(textClassName, alignmentClass, css.text)}>
          <Field data={title} options={options} />
          <Field data={text} options={options} />
          <Field data={callToAction} className={ctaButtonClass} options={options} />
        </div>
      ) : null}
    </BlockContainer>
  );
};

export default BlockDefault;
