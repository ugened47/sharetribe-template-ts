import React from 'react';
import { useIntl } from '../../util/reactIntl';
import { FieldSelect } from '../../components';

interface FieldBooleanProps {
  placeholder?: string;
  name: string;
  id?: string;
  label?: React.ReactNode;
  className?: string;
  rootClassName?: string;
}

const FieldBoolean = (props: FieldBooleanProps) => {
  const intl = useIntl();
  const { placeholder, ...rest } = props;
  const trueLabel = intl.formatMessage({
    id: 'FieldBoolean.yes',
  });
  const falseLabel = intl.formatMessage({
    id: 'FieldBoolean.no',
  });
  const selectProps = {
    ...rest,
    format: (option: boolean | string) => {
      if (option === true) {
        return 'true';
      } else if (option === false) {
        return 'false';
      }
      return '';
    },
    parse: (value: string) => {
      if (value === 'true') {
        return true;
      } else if (value === 'false') {
        return false;
      }
      return '';
    },
  };
  return (
    <FieldSelect {...selectProps}>
      <option value="">{placeholder}</option>
      <option value="true">{trueLabel}</option>
      <option value="false">{falseLabel}</option>
    </FieldSelect>
  );
};

export default FieldBoolean;
