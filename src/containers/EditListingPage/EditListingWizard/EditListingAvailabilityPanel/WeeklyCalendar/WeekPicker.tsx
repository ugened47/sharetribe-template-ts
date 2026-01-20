import React, { useState, Dispatch, SetStateAction } from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';

import {
  getStartOf,
  isDateSameOrAfter,
  timeOfDayFromLocalToTimeZone,
} from '../../../../../util/dates';
import { MAX_AVAILABILITY_EXCEPTIONS_RANGE } from '../availability.helpers';

import {
  FieldDateRangeController,
  Form,
  InlineTextButton,
  OutsideClickHandler,
} from '../../../../../components';

import css from './WeekPicker.module.css';

const KEY_CODE_ESCAPE = 27;
const TODAY = new Date();

interface DateRange {
  startDate?: Date;
  endDate?: Date;
}

interface PickerFormProps {
  children: React.ReactNode;
  initialValues: {
    dates?: DateRange;
  };
  onSubmit: () => void;
  [key: string]: any;
}

const nextMonthFn = (currentMoment: Date, timeZone: string, offset = 1) =>
  getStartOf(currentMoment, 'month', timeZone, offset, 'months');
const prevMonthFn = (currentMoment: Date, timeZone: string, offset = 1) =>
  getStartOf(currentMoment, 'month', timeZone, -1 * offset, 'months');
const endOfRange = (date: Date, dayCountAvailableForBooking: number, timeZone: string) =>
  getStartOf(date, 'day', timeZone, dayCountAvailableForBooking, 'days');

const showNextMonthStepper = (
  currentMonth: Date,
  dayCountAvailableForBooking: number,
  timeZone: string
): boolean => {
  const nextMonthDate = nextMonthFn(currentMonth, timeZone);

  return !isDateSameOrAfter(
    nextMonthDate,
    endOfRange(TODAY, dayCountAvailableForBooking, timeZone)
  );
};

const showPreviousMonthStepper = (currentMonth: Date, timeZone: string): boolean => {
  const prevMonthDate = prevMonthFn(currentMonth, timeZone);
  const currentMonthDate = getStartOf(TODAY, 'month', timeZone);
  return isDateSameOrAfter(prevMonthDate, currentMonthDate);
};

const PickerForm: React.FC<PickerFormProps> = props => {
  return (
    <FinalForm
      {...props}
      onSubmit={() => undefined}
      render={formRenderProps => {
        const { handleSubmit, children } = formRenderProps;

        return (
          <Form onSubmit={handleSubmit} tabIndex={0}>
            <div>{typeof children === 'function' ? children(formRenderProps) : children}</div>
          </Form>
        );
      }}
    />
  );
};

const handleKeyDown = (setIsOpen: Dispatch<SetStateAction<boolean>>) => (e: React.KeyboardEvent) => {
  // Gather all escape presses to close menu
  if (e.keyCode === KEY_CODE_ESCAPE) {
    setIsOpen(false);
  }
};

interface WeekPickerProps {
  rootClassName?: string;
  className?: string;
  label: string;
  date: Date;
  onDateChange: (date: Date) => void;
  timeZone: string;
  initialValues?: {
    dates?: DateRange;
  };
  [key: string]: any;
}

/**
 * A selector for a week.
 * Note: extra props are passed to FieldDateRangeController
 *
 * @component
 * @param {Object} props
 * @param {string?} props.className
 * @param {string?} props.rootClassName
 * @param {string?} props.label
 * @param {Date} props.date
 * @param {Function} props.onDateChange
 * @param {string} props.timeZone IANA time zone key
 * @param {Object?} props.initialValues
 * @param {Object?} props.initialValues.dates date range from the start of the week to its end
 * @returns {JSX.Element} containing a form that allows picking a specific week
 */
const WeekPicker: React.FC<WeekPickerProps> = props => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [currentMonth, setCurrentMonth] = useState<Date>(props.date);

  const {
    rootClassName,
    className,
    label,
    date,
    onDateChange,
    timeZone,
    initialValues,
    ...rest
  } = props;
  const onMonthClick = (startOfMonth: Date) => {
    setCurrentMonth(startOfMonth);
  };
  const classes = classNames(rootClassName || css.root, className);
  const popupClasses = classNames(css.popup, { [css.isOpen]: isOpen });

  return (
    <OutsideClickHandler onOutsideClick={() => setIsOpen(false)}>
      <div className={classes} onKeyDown={handleKeyDown(setIsOpen)}>
        <InlineTextButton className={css.label} onClick={() => setIsOpen(prevState => !prevState)}>
          {label}
        </InlineTextButton>
        <div className={popupClasses}>
          {isOpen ? (
            <PickerForm initialValues={initialValues || {}} onSubmit={() => undefined}>
              <FieldDateRangeController
                name="dates"
                minimumNights={6}
                onChange={({ startDate, endDate }: any) => {
                  onDateChange(startDate);
                  setIsOpen(false);
                }}
                showPreviousMonthStepper={showPreviousMonthStepper(currentMonth, timeZone)}
                showNextMonthStepper={showNextMonthStepper(
                  currentMonth,
                  MAX_AVAILABILITY_EXCEPTIONS_RANGE,
                  timeZone
                )}
                onMonthChange={(date: Date) => {
                  const localizedDate = timeOfDayFromLocalToTimeZone(date, timeZone);
                  const startOfToday = getStartOf(TODAY, 'month', timeZone);
                  const targetMonthFn = localizedDate < currentMonth ? prevMonthFn : nextMonthFn;
                  onMonthClick(targetMonthFn(localizedDate, timeZone));
                  setCurrentMonth(localizedDate);
                }}
                onClose={() => {
                  const startOfToday = getStartOf(TODAY, 'month', timeZone);
                  setCurrentMonth(initialValues?.dates?.startDate || initialValues?.dates?.endDate || startOfToday);
                }}
                {...rest}
              />
            </PickerForm>
          ) : null}
        </div>
      </div>
    </OutsideClickHandler>
  );
};

export default WeekPicker;
