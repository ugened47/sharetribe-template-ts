import React from 'react';
import { Field } from 'react-final-form';
import classNames from 'classnames';
import { ValidationError } from '../../components';

import css from './FieldSelect.module.css';

interface FieldSelectComponentProps {
  rootClassName?: string;
  className?: string;
  selectClassName?: string;
  labelClassName?: string;
  id?: string;
  label?: React.ReactNode;
  input: {
    name: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  };
  meta: {
    valid?: boolean;
    invalid?: boolean;
    touched?: boolean;
    error?: React.ReactNode;
  };
  children: React.ReactNode;
  onChange?: (value: string) => void;
  showLabelAsDisabled?: boolean;
  [key: string]: any;
}

const FieldSelectComponent = (props: FieldSelectComponentProps) => {
  const {
    rootClassName,
    className,
    selectClassName,
    labelClassName,
    id,
    label,
    input,
    meta,
    children,
    onChange,
    showLabelAsDisabled,
    ...rest
  } = props;

  if (label && !id) {
    throw new Error('id required when a label is given');
  }

  const { valid, invalid, touched, error } = meta;

  // Error message and input error styles are only shown if the
  // field has been touched and the validation has failed.
  const hasError = touched && invalid && error;

  const selectClasses = classNames({
    [selectClassName!]: selectClassName,
    [css.selectError]: hasError,
  });

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    input.onChange(e);
    if (onChange) {
      onChange(e.currentTarget.value);
    }
  };

  const selectProps = { className: selectClasses, id, ...input, onChange: handleChange, ...rest };

  const labelClasses = classNames({
    [css.labelDisabled]: showLabelAsDisabled,
    [labelClassName!]: !!labelClassName,
  });

  const classes = classNames(rootClassName || css.root, className);
  return (
    <div className={classes}>
      {label ? (
        <label htmlFor={id} className={labelClasses}>
          {label}
        </label>
      ) : null}
      <select {...selectProps}>{children}</select>
      <ValidationError fieldMeta={meta} />
    </div>
  );
};

/**
 * Final Form Field wrapping <select> input
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.selectClassName add more style rules to <select> component
 * @param {string} props.name Name of the input in Final Form
 * @param {string} props.id Label is optional, but if it is given, an id is also required so the label can reference the input in the `for` attribute
 * @param {ReactNode} props.label
 * @param {ReactNode} props.children
 * @param {boolean} props.disabled Whether the select element is disabled
 * @param {boolean} props.showLabelAsDisabled Whether the label is disabled
 * @returns {JSX.Element} Final Form Field containing <select> input
 */
interface FieldSelectProps {
  name: string;
  className?: string;
  rootClassName?: string;
  selectClassName?: string;
  labelClassName?: string;
  id?: string;
  label?: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
  showLabelAsDisabled?: boolean;
  validate?: (value: any) => any | undefined;
  autoComplete?: string;
  onChange?: (value: string) => void;
}

const FieldSelect = (props: FieldSelectProps) => {
  return <Field component={FieldSelectComponent as any} {...props} />;
};

export default FieldSelect;
