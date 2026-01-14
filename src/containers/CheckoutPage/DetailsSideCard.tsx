import React from 'react';
import classNames from 'classnames';

import { FormattedMessage, IntlShape } from '../../util/reactIntl';
import { propTypes } from '../../util/types';
import { createSlug } from '../../util/urlHelpers';
import { formatMoney } from '../../util/currency';

import {
  AspectRatioWrapper,
  AvatarMedium,
  H4,
  H6,
  NamedLink,
  ResponsiveImage,
} from '../../components';

import css from './CheckoutPage.module.css';

/**
 * A card that displays the listing and booking details on the checkout page.
 *
 * @component
 * @param props - Component props
 * @param props.listing - The listing
 * @param props.listingTitle - The listing title
 * @param props.priceVariantName - The price variant name
 * @param props.author - The author
 * @param props.firstImage - The first image
 * @param props.layoutListingImageConfig - The layout listing image config
 * @param props.speculateTransactionErrorMessage - The speculate transaction error message
 * @param props.showPrice - Whether to show the price
 * @param props.processName - The process name
 * @param props.breakdown - The breakdown
 * @param props.showListingImage - Whether to show the listing image
 * @param props.intl - The intl object
 */
interface DetailsSideCardProps {
  listing: any;
  listingTitle: string;
  priceVariantName?: string;
  author: any;
  firstImage?: any;
  layoutListingImageConfig?: {
    aspectWidth?: number;
    aspectHeight?: number;
    variantPrefix?: string;
  };
  speculateTransactionErrorMessage: React.ReactNode;
  showPrice?: boolean;
  processName: string;
  breakdown?: React.ReactNode;
  showListingImage: boolean;
  intl: IntlShape;
}

const DetailsSideCard: React.FC<DetailsSideCardProps> = props => {
  const {
    listing,
    listingTitle,
    priceVariantName,
    author,
    firstImage,
    layoutListingImageConfig,
    speculateTransactionErrorMessage,
    showPrice,
    processName,
    breakdown,
    showListingImage,
    intl,
  } = props;

  const { price, publicData } = listing?.attributes || {};
  const unitType = publicData?.unitType || 'unknown';

  const { aspectWidth = 1, aspectHeight = 1, variantPrefix = 'listing-card' } =
    layoutListingImageConfig || {};
  const variants = firstImage
    ? Object.keys(firstImage?.attributes?.variants).filter(k => k.startsWith(variantPrefix))
    : [];

  return (
    <div className={css.detailsContainerDesktop} role="complementary">
      {showListingImage && (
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
          <AvatarMedium user={author} disableProfileLink />
        </div>
        <div
          className={classNames(css.detailsHeadings, { [css.noListingImage]: !showListingImage })}
        >
          <H4 as="h2">
            <NamedLink
              name="ListingPage"
              params={{ id: listing?.id?.uuid || "", slug: createSlug(listingTitle) || "" }}
            >
              {listingTitle}
            </NamedLink>
          </H4>
          {showPrice ? (
            <div className={css.priceContainer}>
              <p className={css.price}>{formatMoney(intl, price as any)}</p>
              <div className={css.perUnit}>
                <FormattedMessage
                  id="CheckoutPageWithInquiryProcess.perUnit"
                  values={{ unitType }}
                />
              </div>
            </div>
          ) : null}
        </div>
        {speculateTransactionErrorMessage}
      </div>

      {!!breakdown ? (
        <div className={css.orderBreakdownHeader}>
          {priceVariantName ? (
            <div className={css.bookingPriceVariant}>
              <p>{priceVariantName}</p>
            </div>
          ) : null}

          <H6 as="h3" className={css.orderBreakdownTitle}>
            <FormattedMessage id={`CheckoutPage.${processName}.orderBreakdown`} />
          </H6>
          <hr className={css.totalDivider} />
        </div>
      ) : null}
      {breakdown}
    </div>
  );
};

export default DetailsSideCard;
