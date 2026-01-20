import React from 'react';
import { Field } from 'react-final-form';
import classNames from 'classnames';
import { RangeSlider } from '../../components';

interface RangeSliderInputProps {
  input: {
    value: number[] | unknown;
    onChange: (value: number[]) => void;
    name: string;
  };
  handles?: number[];
  min?: number;
  max?: number;
  step?: number;
  ariaLabels?: string[];
  rootClassName?: string;
  className?: string;
}

const RangeSliderInput = (props: RangeSliderInputProps) => {
  const { input, handles, ...rest } = props;
  const { value, ...inputProps } = input;

  const currentHandles = Array.isArray(value) ? value : handles;
  return <RangeSlider {...inputProps} {...rest} handles={currentHandles as number[]} />;
};

interface FieldRangeSliderProps {
  rootClassName?: string;
  className?: string;
  id?: string;
  label?: React.ReactNode;
  name: string;
  min?: number;
  max?: number;
  step?: number;
  handles?: number[];
  ariaLabels?: string[];
}

const FieldRangeSlider = (props: FieldRangeSliderProps) => {
  const { rootClassName, className, id, label, ...rest } = props;

  if (label && !id) {
    throw new Error('id required when a label is given');
  }

  const inputProps = { id, ...rest };
  const classes = classNames(rootClassName, className);

  return (
    <div className={classes}>
      {label ? <label htmlFor={id}>{label}</label> : null}
      <Field component={RangeSliderInput} {...inputProps} />
    </div>
  );
};

export default FieldRangeSlider;
