import React from 'react';
import classNames from 'classnames';

import { AvatarMedium, AspectRatioWrapper, ResponsiveImage } from '../../../components';

import css from './TransactionPanel.module.css';

interface Image {
  attributes?: {
    variants?: Record<string, unknown>;
  };
}

interface User {
  id?: { uuid: string };
  attributes?: {
    profile?: {
      displayName?: string;
      abbreviatedName?: string;
    };
  };
  profileImage?: Image;
}

interface ListingImageConfig {
  aspectWidth?: number;
  aspectHeight?: number;
  variantPrefix?: string;
}

interface DetailCardImageProps {
  className?: string;
  rootClassName?: string;
  avatarWrapperClassName?: string;
  listingTitle?: string;
  image?: Image;
  provider?: User;
  isCustomer?: boolean;
  listingImageConfig?: ListingImageConfig;
  showListingImage?: boolean;
}

const DetailCardImage: React.FC<DetailCardImageProps> = props => {
  const {
    className,
    rootClassName,
    avatarWrapperClassName,
    listingTitle,
    image,
    provider,
    isCustomer,
    listingImageConfig,
    showListingImage,
  } = props;
  const classes = classNames(rootClassName || css.detailCardImageWrapper, className);
  const { aspectWidth = 1, aspectHeight = 1, variantPrefix = 'listing-card' } = listingImageConfig || {};
  const variants = image
    ? Object.keys(image?.attributes?.variants || {}).filter(k => k.startsWith(variantPrefix))
    : [];

  return (
    <React.Fragment>
      {showListingImage && (
        <AspectRatioWrapper width={aspectWidth} height={aspectHeight} className={classes}>
          <ResponsiveImage
            rootClassName={css.rootForImage}
            alt={listingTitle || ''}
            image={image as any}
            variants={variants}
          />
        </AspectRatioWrapper>
      )}
      {isCustomer ? (
        <div
          className={classNames(css.avatarWrapper, avatarWrapperClassName, {
            [css.noListingImage]: !showListingImage,
          })}
        >
          <AvatarMedium user={provider as any} />
        </div>
      ) : null}
    </React.Fragment>
  );
};

export default DetailCardImage;
