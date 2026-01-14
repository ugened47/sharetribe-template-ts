import React from 'react';

// Import config and utils
import { useIntl } from '../../util/reactIntl';
import {
  SCHEMA_TYPE_ENUM,
  SCHEMA_TYPE_MULTI_ENUM,
  SCHEMA_TYPE_TEXT,
  SCHEMA_TYPE_LONG,
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_YOUTUBE,
} from '../../util/types';
import {
  required,
  nonEmptyArray,
  validateInteger,
  validateYoutubeURL,
} from '../../util/validators';
// Import shared components
import { FieldCheckboxGroup, FieldSelect, FieldTextInput, FieldBoolean } from '../../components';
// Import modules from this directory
import css from './CustomExtendedDataField.module.css';

interface EnumOption {
  option: string;
  label: string;
}

interface SaveConfig {
  placeholderMessage?: string;
  isRequired?: boolean;
  requiredMessage?: string;
  label?: string;
}

interface FieldConfig {
  schemaType?: string;
  enumOptions?: EnumOption[];
  saveConfig?: SaveConfig;
  label?: string;
  minimum?: number;
  maximum?: number;
}

interface CustomExtendedDataFieldProps {
  name: string;
  fieldConfig: FieldConfig;
  defaultRequiredMessage?: string;
  formId?: string;
}

interface FilterOption {
  key: string;
  label: string;
}

const createFilterOptions = (options: EnumOption[]): FilterOption[] =>
  options.map(o => ({ key: `${o.option}`, label: o.label }));

const getLabel = (fieldConfig: FieldConfig): string | undefined =>
  fieldConfig?.saveConfig?.label || fieldConfig?.label;

interface CustomFieldEnumProps extends CustomExtendedDataFieldProps {
  intl: any;
}

const CustomFieldEnum: React.FC<CustomFieldEnumProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId, intl } = props;
  const { enumOptions = [], saveConfig } = fieldConfig || {};
  const { placeholderMessage, isRequired, requiredMessage } = saveConfig || {};
  const requiredMsg = requiredMessage || defaultRequiredMessage || 'Required';
  const validateMaybe = isRequired
    ? { validate: required(requiredMsg) }
    : {};
  const placeholder =
    placeholderMessage ||
    intl.formatMessage({ id: 'CustomExtendedDataField.placeholderSingleSelect' });
  const filterOptions = createFilterOptions(enumOptions);

  const label = getLabel(fieldConfig);

  return filterOptions ? (
    <FieldSelect
      className={css.customField}
      name={name}
      id={formId ? `${formId}.${name}` : name}
      label={label}
      {...validateMaybe}
    >
      <option disabled value="">
        {placeholder}
      </option>
      {filterOptions.map(optionConfig => {
        const key = optionConfig.key;
        return (
          <option key={key} value={key}>
            {optionConfig.label}
          </option>
        );
      })}
    </FieldSelect>
  ) : null;
};

const CustomFieldMultiEnum: React.FC<CustomExtendedDataFieldProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId } = props;
  const { enumOptions = [], saveConfig } = fieldConfig || {};
  const { isRequired, requiredMessage } = saveConfig || {};
  const label = getLabel(fieldConfig);
  const validateMaybe = isRequired
    ? { validate: nonEmptyArray((requiredMessage || defaultRequiredMessage) as any) }
    : {};

  return enumOptions ? (
    <FieldCheckboxGroup
      className={css.customField}
      id={formId ? `${formId}.${name}` : name}
      name={name}
      label={label}
      options={createFilterOptions(enumOptions)}
      {...validateMaybe}
    />
  ) : null;
};

interface CustomFieldTextProps extends CustomExtendedDataFieldProps {
  intl: any;
}

const CustomFieldText: React.FC<CustomFieldTextProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId, intl } = props;
  const { placeholderMessage, isRequired, requiredMessage } = fieldConfig?.saveConfig || {};
  const label = getLabel(fieldConfig);
  const requiredMsg = requiredMessage || defaultRequiredMessage || 'Required';
  const validateMaybe = isRequired
    ? { validate: required(requiredMsg) }
    : {};
  const placeholder =
    placeholderMessage || intl.formatMessage({ id: 'CustomExtendedDataField.placeholderText' });

  return (
    <FieldTextInput
      className={css.customField}
      id={formId ? `${formId}.${name}` : name}
      name={name}
      type="textarea"
      label={label}
      placeholder={placeholder}
      {...validateMaybe}
    />
  );
};

interface CustomFieldLongProps extends CustomExtendedDataFieldProps {
  intl: any;
}

const CustomFieldLong: React.FC<CustomFieldLongProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId, intl } = props;
  const { minimum, maximum, saveConfig } = fieldConfig;
  const { placeholderMessage, isRequired, requiredMessage } = saveConfig || {};
  const label = getLabel(fieldConfig);
  const placeholder =
    placeholderMessage || intl.formatMessage({ id: 'CustomExtendedDataField.placeholderLong' });
  const numberTooSmallMessage = intl.formatMessage(
    { id: 'CustomExtendedDataField.numberTooSmall' },
    { min: minimum }
  );
  const numberTooBigMessage = intl.formatMessage(
    { id: 'CustomExtendedDataField.numberTooBig' },
    { max: maximum }
  );

  // Field with schema type 'long' will always be validated against min & max
  const validate = (value: number | null, min?: number, max?: number): string | undefined => {
    const requiredMsg = requiredMessage || defaultRequiredMessage || 'Required';
    return isRequired && value == null
      ? requiredMsg
      : validateInteger(value as any, max as any, min as any, numberTooSmallMessage, numberTooBigMessage);
  };

  return (
    <FieldTextInput
      className={css.customField}
      id={formId ? `${formId}.${name}` : name}
      name={name}
      type="number"
      step="1"
      parse={(value: string) => {
        const parsed = Number.parseInt(value, 10);
        return Number.isNaN(parsed) ? null : parsed;
      }}
      label={label}
      placeholder={placeholder}
      validate={(value: unknown) => validate(value as number | null, minimum, maximum)}
      onWheel={(e: React.WheelEvent<HTMLInputElement>) => {
        // fix: number input should not change value on scroll
        if (e.target === document.activeElement) {
          // Prevent the input value change, because we prefer page scrolling
          (e.target as HTMLInputElement).blur();

          // Refocus immediately, on the next tick (after the current function is done)
          setTimeout(() => {
            (e.target as HTMLInputElement).focus();
          }, 0);
        }
      }}
    />
  );
};

interface CustomFieldBooleanProps extends CustomExtendedDataFieldProps {
  intl: any;
}

const CustomFieldBoolean: React.FC<CustomFieldBooleanProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId, intl } = props;
  const { placeholderMessage, isRequired, requiredMessage } = fieldConfig?.saveConfig || {};
  const label = getLabel(fieldConfig);
  const requiredMsg = requiredMessage || defaultRequiredMessage || 'Required';
  const validateMaybe = isRequired
    ? { validate: required(requiredMsg) }
    : {};
  const placeholder =
    placeholderMessage || intl.formatMessage({ id: 'CustomExtendedDataField.placeholderBoolean' });

  return (
    <FieldBoolean
      className={css.customField}
      id={formId ? `${formId}.${name}` : name}
      name={name}
      label={label}
      placeholder={placeholder}
      {...validateMaybe}
    />
  );
};

interface CustomFieldYoutubeProps extends CustomExtendedDataFieldProps {
  intl: any;
}

const CustomFieldYoutube: React.FC<CustomFieldYoutubeProps> = props => {
  const { name, fieldConfig, defaultRequiredMessage, formId, intl } = props;
  const { placeholderMessage, isRequired, requiredMessage } = fieldConfig?.saveConfig || {};
  const label = getLabel(fieldConfig);
  const placeholder =
    placeholderMessage ||
    intl.formatMessage({ id: 'CustomExtendedDataField.placeholderYoutubeVideoURL' });

  const notValidUrlMessage = intl.formatMessage({
    id: 'CustomExtendedDataField.notValidYoutubeVideoURL',
  });

  const validate = (value: string | null): string | undefined => {
    const requiredMsg = requiredMessage || defaultRequiredMessage || 'Required';
    return isRequired && value == null
      ? requiredMsg
      : validateYoutubeURL(value || '', notValidUrlMessage);
  };

  return (
    <FieldTextInput
      className={css.customField}
      id={formId ? `${formId}.${name}` : name}
      name={name}
      type="text"
      label={label}
      placeholder={placeholder}
      validate={(value: unknown) => validate(value as string | null)}
    />
  );
};

/**
 * Return Final Form field for each configuration according to schema type.
 *
 * These custom extended data fields are for generating input fields from configuration defined
 * in marketplace-custom-config.js. Other panels in EditListingWizard might add more extended data
 * fields (e.g. shipping fee), but these are independently customizable.
 *
 * @param {Object} props should contain fieldConfig that defines schemaType, enumOptions?, and
 * saveConfig for the field.
 */
const CustomExtendedDataField: React.FC<CustomExtendedDataFieldProps> = props => {
  const intl = useIntl();
  const { enumOptions = [], schemaType } = props?.fieldConfig || {};
  const renderFieldComponent = (
    FieldComponent: React.ComponentType<any>,
    props: CustomExtendedDataFieldProps
  ) => <FieldComponent {...props} intl={intl} />;

  return schemaType === SCHEMA_TYPE_ENUM && enumOptions
    ? renderFieldComponent(CustomFieldEnum, props)
    : schemaType === SCHEMA_TYPE_MULTI_ENUM && enumOptions
    ? renderFieldComponent(CustomFieldMultiEnum, props)
    : schemaType === SCHEMA_TYPE_TEXT
    ? renderFieldComponent(CustomFieldText, props)
    : schemaType === SCHEMA_TYPE_LONG
    ? renderFieldComponent(CustomFieldLong, props)
    : schemaType === SCHEMA_TYPE_BOOLEAN
    ? renderFieldComponent(CustomFieldBoolean, props)
    : schemaType === SCHEMA_TYPE_YOUTUBE
    ? renderFieldComponent(CustomFieldYoutube, props)
    : null;
};

export default CustomExtendedDataField;
