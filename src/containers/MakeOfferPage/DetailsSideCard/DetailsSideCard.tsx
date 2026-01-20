import React from 'react';
import classNames from 'classnames';

import { FormattedMessage } from '../../../util/reactIntl';
import { propTypes } from '../../../util/types';
import type { Money, UUID } from '../../../util/sdkLoader';
import { createSlug } from '../../../util/urlHelpers';
import { formatMoney } from '../../../util/currency';

import {
  AspectRatioWrapper,
  AvatarMedium,
  H4,
  NamedLink,
  ResponsiveImage,
} from '../../../components';

import css from './DetailsSideCard.module.css';

interface LayoutListingImageConfig {
  aspectWidth?: number;
  aspectHeight?: number;
  variantPrefix?: string;
}

/**
 * A card that displays the listing and booking details on the MakeOfferPage.
 *
 * @component
 * @param {Object} props
 * @param {propTypes.listing} props.listing - The listing
 * @param {string} props.listingTitle - The listing title
 * @param {propTypes.user} props.author - The author
 * @param {propTypes.image} props.firstImage - The first image
 * @param {boolean} props.showListingImage - Whether to show the listing image
 * @param {Object} props.layoutListingImageConfig - The layout listing image config
 * @param {ReactNode} props.speculateTransactionErrorMessage - The speculate transaction error message
 * @param {boolean} props.showPrice - Whether to show the price
 * @param {intlShape} props.intl - The intl object
 */
interface DetailsSideCardProps {
  listing?: any;
  listingTitle: string;
  author?: any;
  firstImage?: any;
  showListingImage: boolean;
  layoutListingImageConfig?: LayoutListingImageConfig;
  speculateTransactionErrorMessage?: React.ReactNode;
  showPrice: boolean;
  intl: any;
}

const DetailsSideCard: React.FC<DetailsSideCardProps> = props => {
  const {
    listing,
    listingTitle,
    author,
    firstImage,
    layoutListingImageConfig,
    speculateTransactionErrorMessage,
    showPrice,
    showListingImage,
    intl,
  } = props;
  // TODO: consider if a order breakdown is needed?

  const { price, publicData } = listing?.attributes || {};
  const unitType = publicData?.unitType || 'unknown';

  const { aspectWidth = 1, aspectHeight = 1, variantPrefix = 'listing-card' } =
    layoutListingImageConfig || {};
  const variants = firstImage
    ? Object.keys(firstImage?.attributes?.variants).filter(k => k.startsWith(variantPrefix))
    : [];

  return (
    <div className={css.detailsContainerDesktop} role="complementary">
      {showListingImage && firstImage && (
        <AspectRatioWrapper
          width={aspectWidth}
          height={aspectHeight}
          className={css.detailsAspectWrapper}
        >
          <ResponsiveImage
            rootClassName={css.rootForImage}
            alt={listingTitle}
            image={firstImage as any}
            variants={variants}
          />
        </AspectRatioWrapper>
      )}
      <div className={css.listingDetailsWrapper}>
        <div className={classNames(css.avatarWrapper, { [css.noListingImage]: !showListingImage })}>
          <AvatarMedium user={author || null} disableProfileLink />
        </div>
        <div
          className={classNames(css.detailsHeadings, { [css.noListingImage]: !showListingImage })}
        >
          <H4 as="h2">
            <NamedLink
              name="ListingPage"
              params={{ id: listing?.id?.uuid || '', slug: createSlug(listingTitle) || '' }}
            >
              {listingTitle}
            </NamedLink>
          </H4>
          {showPrice && price ? (
            <div className={css.priceContainer}>
              <p className={css.price}>{formatMoney(intl, price as any)}</p>
              <div className={css.perUnit}>
                <FormattedMessage id="MakeOfferPage.perUnit" values={{ unitType }} />
              </div>
            </div>
          ) : null}
        </div>
        {speculateTransactionErrorMessage}
      </div>
    </div>
  );
};

export default DetailsSideCard;
