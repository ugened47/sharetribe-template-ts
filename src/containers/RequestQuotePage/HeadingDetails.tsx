import React from 'react';
import { IntlShape } from 'react-intl';
import type { Money } from '../../util/sdkLoader';

// Import contexts and util modules
import { FormattedMessage } from '../../util/reactIntl';
import { displayPrice } from '../../util/configHelpers';
import { formatMoney } from '../../util/currency';
import { createSlug } from '../../util/urlHelpers';

// Import shared components
import { H4, NamedLink } from '../../components';

import css from './RequestQuotePage.module.css';

interface ListingTypeConfig {
  listingType: string;
  label: string;
  transactionType?: {
    process: string;
    alias: string;
    unitType: string;
  };
}

interface HeadingDetailsProps {
  intl: IntlShape;
  listing: {
    id?: {
      uuid: string;
    };
  } | null;
  listingTitle: string;
  listingTypeConfig?: ListingTypeConfig;
  price?: typeof Money;
}

export const HeadingDetails: React.FC<HeadingDetailsProps> = props => {
  const { intl, listing, listingTitle, listingTypeConfig, price } = props;

  const listingTitleLink = (
    <NamedLink
      name="ListingPage"
      params={{ id: listing?.id?.uuid || '', slug: createSlug(listingTitle) || "" }}
    >
      {listingTitle}
    </NamedLink>
  );

  const showPrice = listingTypeConfig ? displayPrice(listingTypeConfig) : false;

  return (
    <H4 as="h2" className={css.detailsHeadingMobile}>
      <FormattedMessage
        id="RequestQuotePage.listingTitle"
        values={{ listingTitle: listingTitleLink }}
      />

      {showPrice && price ? (
        <>
          <br />
          <span className={css.headingPrice}>{formatMoney(intl, price as any)}</span>
        </>
      ) : null}
    </H4>
  );
};

export default HeadingDetails;
