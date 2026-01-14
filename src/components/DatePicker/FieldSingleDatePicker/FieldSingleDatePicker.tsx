/**
 * Provides a single date picker for Final Forms
 *
 * NOTE: On mobile screens, this puts the input on read-only mode.
 * Trying to enter date string (ISO formatted or US) on mobile browsers is more confusing that just tapping a date.
 */

import React from 'react';
import { Field } from 'react-final-form';
import classNames from 'classnames';

import { useConfiguration } from '../../../context/configurationContext';
import { getStartOf, isInRange } from '../../../util/dates';

import { ValidationError } from '../../../components';

import SingleDatePicker from '../DatePickers/SingleDatePicker';
import css from './FieldSingleDatePicker.module.css';

const MAX_MOBILE_SCREEN_WIDTH = 768;

interface SingleDateValue {
  date?: Date;
}

interface FieldInputProps {
  onChange: (value: SingleDateValue) => void;
  value?: SingleDateValue;
  type?: string;
  checked?: boolean;
}

interface FieldMetaProps {
  touched?: boolean;
  error?: string;
}

interface FieldSingleDatePickerComponentProps {
  className?: string;
  rootClassName?: string;
  id?: string;
  label?: string;
  showLabelAsDisabled?: boolean;
  input: FieldInputProps;
  meta: FieldMetaProps;
  useMobileMargins?: boolean;
  showErrorMessage?: boolean;
  onChange?: (value: SingleDateValue) => void;
  isDayBlocked?: (day: Date) => boolean;
  isOutsideRange: (day: Date) => boolean;
  disabled?: boolean;
}

const handleChange = (parentOnChange?: (value: SingleDateValue) => void, fieldOnChange?: (value: any) => void) => (value: Date) => {
  // If "onChange" callback is passed through the props,
  // it can notify the parent when the content of the input has changed.
  if (parentOnChange) {
    parentOnChange({ date: value });
  }
  // Notify Final Form that the input has changed.
  if (fieldOnChange) {
    fieldOnChange({ date: value });
  }
};

const FieldSingleDatePickerComponent: React.FC<FieldSingleDatePickerComponentProps> = props => {
  const {
    className,
    rootClassName,
    id,
    label,
    showLabelAsDisabled,
    input,
    meta,
    useMobileMargins,
    showErrorMessage,
    onChange: parentOnChange,
    isDayBlocked = () => false,
    isOutsideRange,
    disabled,
    ...rest
  } = props;

  if (label && !id) {
    throw new Error('id required when a label is given');
  }

  const { onChange: fieldOnChange, type, checked, value, ...restOfInput } = input;
  const inputProps = {
    id,
    onChange: handleChange(parentOnChange, fieldOnChange),
    useMobileMargins,
    readOnly: typeof window !== 'undefined' && window.innerWidth < MAX_MOBILE_SCREEN_WIDTH,
    isDayBlocked: (day: Date) => {
      return isOutsideRange(day) || isDayBlocked(day);
    },
    value: value?.date,
    ...restOfInput,
    ...rest,
    disabled,
  };

  const classes = classNames(rootClassName || css.fieldRoot, className);
  const errorClasses = classNames({ [css.mobileMargins]: useMobileMargins });

  return (
    <div className={classes}>
      {label ? (
        <label
          className={classNames({
            [css.mobileMargins]: useMobileMargins,
            [css.labelDisabled]: showLabelAsDisabled,
          })}
          htmlFor={id}
        >
          {label}
        </label>
      ) : null}
      <SingleDatePicker {...inputProps} />
      {showErrorMessage ? <ValidationError className={errorClasses} fieldMeta={meta} /> : null}
    </div>
  );
};

/**
 * A component that provides a single date picker for Final Forms.
 *
 * NOTE: On mobile screens, this puts the input on read-only mode.
 * Trying to enter date string (ISO formatted or US) on mobile browsers is more confusing that just tapping a date.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.rootClassName] - Custom class that overrides the default class for the root element
 * @param {string} [props.inputClassName] - Custom class that extends the default class for the container of the input element
 * @param {string} [props.popupClassName] - Custom class that over the default class for the popup element css.poup
 * @param {string} [props.id] - The ID of the input
 * @param {string} [props.label] - The label of the input
 * @param {boolean} [props.showLabelAsDisabled] - Whether to show the label as disabled
 * @param {string} [props.placeholderText] - The placeholder text of the input
 * @param {boolean} [props.useMobileMargins] - Whether to use mobile margins (allowing the input to expand to the full width of the screen)
 * @param {Function} [props.isOutsideRange] - The function to check if a day is outside the range
 * @param {Function} [props.isDayBlocked] - The function to check if a day is blocked
 * @param {Function} [props.onChange] - The function to handle the change of the input
 * @param {number} [props.firstDayOfWeek] - The first day of the week (0-6, default to value set in configuration)
 * @returns {JSX.Element} FieldSingleDatePicker component
 */
interface FieldSingleDatePickerProps {
  className?: string;
  rootClassName?: string;
  inputClassName?: string;
  popupClassName?: string;
  id?: string;
  label?: string;
  showLabelAsDisabled?: boolean;
  placeholderText?: string;
  useMobileMargins?: boolean;
  isDayBlocked?: (day: Date) => boolean;
  isOutsideRange?: (day: Date) => boolean;
  onChange?: (value: SingleDateValue) => void;
  firstDayOfWeek?: number;
  showErrorMessage?: boolean;
  disabled?: boolean;
  name?: string;
  format?: (value: any) => any;
  parse?: (value: any) => any;
  validate?: (value: any) => any;
  showPreviousMonthStepper?: boolean;
  showNextMonthStepper?: boolean;
  onMonthChange?: (date: Date) => void;
  onClose?: () => void;
}

const FieldSingleDatePicker: React.FC<FieldSingleDatePickerProps> = props => {
  const config = useConfiguration() as {
    localization: { firstDayOfWeek: number };
    stripe?: { dayCountAvailableForBooking: number };
  };
  const { isOutsideRange, firstDayOfWeek, disabled, ...rest } = props;

  // Outside range -><- today ... today+available days -1 -><- outside range
  const defaultIsOutSideRange = (day: Date) => {
    const endOfRange = config.stripe?.dayCountAvailableForBooking;
    const start = getStartOf(new Date(), 'day');
    const end = getStartOf(start, 'day', undefined, endOfRange, 'days');
    return !isInRange(day, start, end, 'day');
  };
  const defaultFirstDayOfWeek = config.localization.firstDayOfWeek;
  return (
    // @ts-ignore - Final Form Field type incompatibility
    <Field
      component={FieldSingleDatePickerComponent as any}
      isOutsideRange={isOutsideRange || defaultIsOutSideRange}
      firstDayOfWeek={firstDayOfWeek || defaultFirstDayOfWeek}
      disabled={disabled}
      {...rest}
    />
  );
};

export default FieldSingleDatePicker;
