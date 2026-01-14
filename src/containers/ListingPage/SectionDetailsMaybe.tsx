import React from 'react';

import { FormattedMessage } from '../../util/reactIntl';
import { isFieldForListingType } from '../../util/fieldHelpers';

import { Heading } from '../../components';

import css from './ListingPage.module.css';

interface SectionDetailsMaybeProps {
  publicData?: any;
  metadata?: Record<string, any>;
  listingFieldConfigs?: any[];
  isFieldForCategory: Function;
  intl: any;
}

interface DetailField {
  key: string;
  value: any;
  label: string;
}

interface FieldConfig {
  key: string;
  schemaType: string;
  enumOptions?: Array<{ option: string; label: string }>;
  showConfig?: {
    isDetail?: boolean;
    label: string;
  };
}

const SectionDetailsMaybe = (props: SectionDetailsMaybeProps) => {
  const { publicData, metadata = {}, listingFieldConfigs, isFieldForCategory, intl } = props;

  if (!publicData || !listingFieldConfigs) {
    return null;
  }

  const pickListingFields = (
    filteredConfigs: DetailField[],
    config: FieldConfig
  ): DetailField[] => {
    const { key, schemaType, enumOptions, showConfig } = config;
    const listingType = publicData.listingType;
    const isTargetListingType = isFieldForListingType(listingType, config);
    const isTargetCategory = isFieldForCategory(config);

    if (!showConfig || !showConfig.isDetail) {
      return filteredConfigs;
    }

    const { isDetail, label } = showConfig;
    const publicDataValue = publicData[key];
    const metadataValue = metadata[key];
    const value = typeof publicDataValue != null ? publicDataValue : metadataValue;

    if (isDetail && isTargetListingType && isTargetCategory && typeof value !== 'undefined') {
      const findSelectedOption = (enumValue: string) =>
        enumOptions?.find(o => enumValue === `${o.option}`);
      const getBooleanMessage = (value: boolean) =>
        value
          ? intl.formatMessage({ id: 'SearchPage.detailYes' })
          : intl.formatMessage({ id: 'SearchPage.detailNo' });
      const optionConfig = findSelectedOption(String(value));

      return schemaType === 'enum'
        ? filteredConfigs.concat({ key, value: optionConfig?.label, label })
        : schemaType === 'boolean'
        ? filteredConfigs.concat({ key, value: getBooleanMessage(Boolean(value)), label })
        : schemaType === 'long'
        ? filteredConfigs.concat({ key, value, label })
        : filteredConfigs;
    }
    return filteredConfigs;
  };

  const existingListingFields = listingFieldConfigs.reduce(pickListingFields, []);

  return existingListingFields.length > 0 ? (
    <section className={css.sectionDetails}>
      <Heading as="h2" rootClassName={css.sectionHeading}>
        <FormattedMessage id="ListingPage.detailsTitle" />
      </Heading>
      <ul className={css.details}>
        {existingListingFields.map((detail: DetailField) => (
          <li key={detail.key} className={css.detailsRow}>
            <span className={css.detailLabel}>{detail.label}</span>
            <span>{detail.value}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
};

export default SectionDetailsMaybe;