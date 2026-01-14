import React from 'react';
import { FormattedMessage } from '../../util/reactIntl';
import { Heading } from '../../components';
import { getFieldValue } from '../../util/fieldHelpers';

import css from './ProfilePage.module.css';

interface UserFieldConfig {
  key: string;
  schemaType: string;
  enumOptions?: Array<{ option: string; label: string }>;
  userTypeConfig?: {
    limitToUserTypeIds?: boolean;
    userTypeIds?: string[];
  };
  showConfig?: {
    label?: string;
    displayInProfile?: boolean;
  };
}

interface SectionDetailsMaybeProps {
  publicData?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  userFieldConfig?: UserFieldConfig[];
  intl: import('react-intl').IntlShape;
}

const SectionDetailsMaybe: React.FC<SectionDetailsMaybeProps> = props => {
  const { publicData, metadata, userFieldConfig, intl } = props;

  if (!publicData || !userFieldConfig) {
    return null;
  }

  const pickUserFields = (filteredConfigs: Array<{ key: string; value: string; label: string }>, config: UserFieldConfig) => {
    const { key, schemaType, enumOptions, userTypeConfig = {}, showConfig = {} } = config;
    const { limitToUserTypeIds, userTypeIds } = userTypeConfig;
    const userType = publicData.userType as string | undefined;
    const isTargetUserType = !limitToUserTypeIds || (userTypeIds?.includes(userType || '') ?? false);

    const { label, displayInProfile } = showConfig;
    const publicDataValue = getFieldValue(publicData, key);
    const metadataValue = getFieldValue(metadata, key);
    const value = publicDataValue !== null ? publicDataValue : metadataValue;

    if (displayInProfile && isTargetUserType && value !== null) {
      const findSelectedOption = (enumValue: unknown) => enumOptions?.find(o => enumValue === `${o.option}`);
      const getBooleanMessage = (value: unknown) =>
        value
          ? intl.formatMessage({ id: 'ProfilePage.detailYes' })
          : intl.formatMessage({ id: 'ProfilePage.detailNo' });
      const optionConfig = findSelectedOption(value);

      return schemaType === 'enum'
        ? filteredConfigs.concat({ key, value: optionConfig?.label || '', label: label || '' })
        : schemaType === 'boolean'
        ? filteredConfigs.concat({ key, value: getBooleanMessage(value), label: label || '' })
        : schemaType === 'long'
        ? filteredConfigs.concat({ key, value: String(value), label: label || '' })
        : filteredConfigs;
    }
    return filteredConfigs;
  };

  const existingUserFields = userFieldConfig.reduce(pickUserFields, []);

  return existingUserFields.length > 0 ? (
    <div className={css.sectionDetails}>
      <Heading as="h2" rootClassName={css.sectionHeading}>
        <FormattedMessage id="ProfilePage.detailsTitle" />
      </Heading>
      <ul className={css.details}>
        {existingUserFields.map(detail => (
          <li key={detail.key} className={css.detailsRow}>
            <span className={css.detailLabel}>{detail.label}</span>
            <span>{detail.value}</span>
          </li>
        ))}
      </ul>
    </div>
  ) : null;
};

export default SectionDetailsMaybe;
