/**
 * Provides a date range picker for Final Forms
 *
 *
 * NOTE: On mobile screens, this puts the input on read-only mode.
 * Trying to enter date string (ISO formatted or US) on mobile browsers is more confusing that just tapping a date.
 */

import React from 'react';
import { Field } from 'react-final-form';
import classNames from 'classnames';
import type { TimeSlot } from '@vansite/ts-sharetribe-flex-sdk';

import { useConfiguration } from '../../../context/configurationContext';
import { getStartOf, isInRange } from '../../../util/dates';
import { ValidationError } from '../../../components';

import DateRangePicker from '../DatePickers/DateRangePicker';
import css from './FieldDateRangePicker.module.css';

const MAX_MOBILE_SCREEN_WIDTH = 768;

interface DateRangeValue {
  startDate?: Date;
  endDate?: Date;
}

interface FieldInputProps {
  onChange: (value: DateRangeValue) => void;
  value?: DateRangeValue;
  type?: string;
  checked?: boolean;
}

interface FieldMetaProps {
  touched?: boolean;
  error?: string;
}

interface FieldDateRangePickerComponentProps {
  className?: string;
  rootClassName?: string;
  isDaily?: boolean;
  startDateId?: string;
  startDateLabel?: string;
  endDateId?: string;
  endDateLabel?: string;
  showLabelAsDisabled?: boolean;
  input: FieldInputProps;
  onChange?: (value: DateRangeValue) => void;
  meta: FieldMetaProps;
  useMobileMargins?: boolean;
  isDayBlocked?: (day: Date) => boolean;
  isOutsideRange: (day: Date) => boolean;
}

const handleChange = (parentOnChange?: (value: DateRangeValue) => void, fieldOnChange?: (value: any) => void) => (value: Date[]) => {
  const [startDate, endDate] = value;
  // If "onChange" callback is passed through the props,
  // it can notify the parent when the content of the input has changed.
  if (parentOnChange) {
    parentOnChange({ startDate, endDate });
  }
  // Notify Final Form that the input has changed.
  if (fieldOnChange) {
    fieldOnChange({ startDate, endDate });
  }
};

const FieldDateRangePickerComponent: React.FC<FieldDateRangePickerComponentProps> = props => {
  const {
    className,
    rootClassName,
    isDaily,
    startDateId,
    startDateLabel,
    endDateId,
    endDateLabel,
    showLabelAsDisabled,
    input,
    onChange: parentOnChange,
    meta,
    useMobileMargins,
    isDayBlocked = () => false,
    isOutsideRange,
    ...rest
  } = props;

  if (startDateLabel && !startDateId) {
    throw new Error('startDateId required when a startDateLabel is given');
  }

  if (endDateLabel && !endDateId) {
    throw new Error('endDateId required when a endDateLabel is given');
  }

  // eslint-disable-next-line no-unused-vars
  const { onChange: fieldOnChange, type, checked, value, ...restOfInput } = input;
  const isDate = (d: any): d is Date => d instanceof Date && !isNaN(d.getTime());
  const { startDate, endDate } = value || {};
  const valueArray = [startDate, endDate].filter(d => isDate(d));

  const inputProps = {
    inputClassName: css.input,
    onChange: handleChange(parentOnChange, fieldOnChange),
    isDayBlocked: (day: Date) => {
      return isOutsideRange(day) || isDayBlocked(day);
    },
    isDaily,
    minimumNights: isDaily ? 0 : 1,
    readOnly: typeof window !== 'undefined' && window.innerWidth < MAX_MOBILE_SCREEN_WIDTH,
    value: (valueArray.length > 0 ? valueArray : null) as Date[] | null,
    ...restOfInput,
    ...rest,
    startDateId,
    endDateId,
  };
  const classes = classNames(rootClassName || css.fieldRoot, className, {
    [css.mobileMargins]: useMobileMargins,
  });

  return (
    <div className={classes}>
      {startDateLabel && endDateLabel ? (
        <div className={classNames(css.labels)}>
          <label
            className={classNames(css.startDateLabel, { [css.labelDisabled]: showLabelAsDisabled })}
            htmlFor={startDateId}
          >
            {startDateLabel}
          </label>
          <label
            className={classNames(css.endDateLabel, { [css.labelDisabled]: showLabelAsDisabled })}
            htmlFor={endDateId}
          >
            {endDateLabel}
          </label>
        </div>
      ) : null}

      <DateRangePicker {...inputProps} />
      <ValidationError fieldMeta={meta} />
    </div>
  );
};

/**
 * A component that provides a date range picker for Final Forms.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.rootClassName] - Custom class that overrides the default class for the root element
 * @param {boolean} [props.isDaily] - Whether the date range is daily
 * @param {boolean} [props.useMobileMargins] - Whether to use mobile margins (allowing the input to expand to the full width of the screen)
 * @param {string} [props.endDateId] - The ID of the end date input
 * @param {string} [props.endDateLabel] - The label of the end date input
 * @param {string} [props.startDateId] - The ID of the start date input
 * @param {string} [props.startDateLabel] - The label of the start date input
 * @param {boolean} [props.showLabelAsDisabled] - Whether to show the label as disabled
 * @param {Function} [props.isOutsideRange] - The function to check if a day is outside the range
 * @param {number} [props.firstDayOfWeek] - The first day of the week (0-6, default to value set in configuration)
 * @returns {JSX.Element} FieldDateRangePicker component
 */
interface FieldDateRangePickerProps {
  className?: string;
  rootClassName?: string;
  name?: string;
  isDaily?: boolean;
  useMobileMargins?: boolean;
  endDateId?: string;
  endDateLabel?: string;
  startDateId?: string;
  startDateLabel?: string;
  startDatePlaceholderText?: string;
  endDatePlaceholderText?: string;
  showLabelAsDisabled?: boolean;
  isDayBlocked?: (day: Date) => boolean;
  isOutsideRange?: (day: Date) => boolean;
  isBlockedBetween?: ((range: [Date, Date]) => boolean) | null;
  firstDayOfWeek?: number;
  format?: (value: any) => any;
  parse?: (value: any) => any;
  onChange?: (value: any) => void;
  validate?: (value: any) => any;
  disabled?: boolean;
  showPreviousMonthStepper?: boolean;
  showNextMonthStepper?: boolean;
  showPreviousMonthButton?: boolean;
  showNextMonthButton?: boolean;
  onMonthChange?: (date: Date) => void;
  onClose?: () => void;
}

const FieldDateRangePicker: React.FC<FieldDateRangePickerProps> = props => {
  const config = useConfiguration() as {
    localization: { firstDayOfWeek: number };
    stripe?: { dayCountAvailableForBooking: number };
  };
  const { isOutsideRange, firstDayOfWeek, ...rest } = props;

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
      component={FieldDateRangePickerComponent as any}
      isOutsideRange={isOutsideRange || defaultIsOutSideRange}
      firstDayOfWeek={firstDayOfWeek || defaultFirstDayOfWeek}
      {...rest}
    />
  );
};

export default FieldDateRangePicker;
