import React from 'react';
import classNames from 'classnames';

import { H4 } from '../../../components';

import css from './TransactionPanel.module.css';
import { formatMoney } from '../../../util/currency';
import type { Money } from '../../../util/sdkLoader';

// Functional component as a helper to build detail card headings
interface DetailCardHeadingsMaybeProps {
  showDetailCardHeadings?: boolean;
  listingTitle?: string;
  subTitle?: string;
  showPrice?: boolean;
  price?: typeof Money;
  showListingImage?: boolean;
  intl: import('react-intl').IntlShape;
}

const DetailCardHeadingsMaybe: React.FC<DetailCardHeadingsMaybeProps> = props => {
  const {
    showDetailCardHeadings,
    listingTitle,
    subTitle,
    showPrice,
    price,
    showListingImage,
    intl,
  } = props;

  return showDetailCardHeadings ? (
    <div
      className={classNames(css.detailCardHeadings, { [css.noListingImage]: !showListingImage })}
    >
      <H4 as="h2" className={css.detailCardTitle}>
        {listingTitle}

        {showPrice && price ? (
          <>
            <br />
            <span className={css.inquiryPrice}>{formatMoney(intl, price as any)}</span>
          </>
        ) : null}
      </H4>
      {subTitle ? <p className={css.detailCardSubtitle}>{subTitle}</p> : null}
    </div>
  ) : null;
};

export default DetailCardHeadingsMaybe;
