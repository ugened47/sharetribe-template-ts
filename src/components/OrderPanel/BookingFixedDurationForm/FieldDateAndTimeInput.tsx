import React, { useEffect, useState, FC, Dispatch, SetStateAction } from 'react';
import { Field } from 'react-final-form';
import classNames from 'classnames';
import { IntlShape } from 'react-intl';

import appSettings from '../../../config/settings';
import {
  isInRange,
  isSameDate,
  timeOfDayFromLocalToTimeZone,
  timeOfDayFromTimeZoneToLocal,
  isDateSameOrAfter,
  findNextBoundary,
  timestampToDate,
  monthIdString,
  getStartOf,
  stringifyDateToISO8601,
  getBoundaries,
  bookingTimeUnits,
} from '../../../util/dates';
import { timeSlotsPerDate } from '../../../util/generators';
import { bookingDateRequired } from '../../../util/validators';
import { FieldSingleDatePicker, FieldSelect } from '../../../components';

import {
  TODAY,
  isToday,
  nextMonthFn,
  prevMonthFn,
  endOfRange,
  getPlaceholder,
  getMonthlyFetchRange,
  getAllTimeSlots,
  getTimeSlotsOnDate,
  getTimeSlotsOnSelectedDate,
  showNextMonthStepper,
  showPreviousMonthStepper,
} from '../booking.shared';

import css from './FieldDateAndTimeInput.module.css';

interface TimeSlot {
  attributes: {
    start: Date;
    end: Date;
    seats: number;
  };
}

interface MonthlyTimeSlotData {
  timeSlots?: TimeSlot[];
  fetchTimeSlotsError?: Error;
  fetchTimeSlotsInProgress?: boolean;
}

interface MonthlyTimeSlots {
  [key: string]: MonthlyTimeSlotData;
}

interface TimeSlotsForDate {
  [key: string]: {
    timeSlots?: TimeSlot[];
  };
}

interface PriceVariant {
  name: string;
  bookingLengthInMinutes: number;
}

interface StartTimeBoundary {
  timestamp: string;
  timeOfDay: string;
}

interface FormValues {
  bookingStartDate?: { date: Date };
  bookingStartTime?: string;
  bookingEndTime?: string;
  priceVariantName?: string;
  seats?: number;
}

const findLastAdjacent = (index: number, timeSlots: TimeSlot[]): number => {
  const current = timeSlots[index];
  const next = timeSlots[index + 1];
  return next && isSameDate(current.attributes.end, next.attributes.start)
    ? findLastAdjacent(index + 1, timeSlots)
    : index;
};

interface GetAvailableStartTimesParams {
  intl: IntlShape;
  timeZone: string;
  bookingStart: Date | null;
  timeSlotsOnSelectedDate: TimeSlot[];
  bookingLengthInMinutes?: number;
  startTimeInterval?: number;
}

const getAvailableStartTimes = (params: GetAvailableStartTimesParams): StartTimeBoundary[] => {
  const {
    intl,
    timeZone,
    bookingStart,
    timeSlotsOnSelectedDate,
    bookingLengthInMinutes,
    startTimeInterval,
  } = params;

  if (timeSlotsOnSelectedDate.length === 0 || !timeSlotsOnSelectedDate[0] || !bookingStart) {
    return [];
  }
  const bookingStartDate = getStartOf(bookingStart, 'day', timeZone);
  const nextDay = getStartOf(bookingStartDate, 'day', timeZone, 1, 'days');
  const timeUnitConfig = (bookingTimeUnits as any)[startTimeInterval || 60];
  const overlapWithNextDay = !!timeUnitConfig?.timeUnitInMinutes
    ? (bookingLengthInMinutes || 60) - timeUnitConfig.timeUnitInMinutes
    : (bookingLengthInMinutes || 60);
  const nextDayPlusBookingLength = getStartOf(
    nextDay,
    'minute',
    timeZone,
    overlapWithNextDay,
    'minutes'
  );

  const allStartTimes = timeSlotsOnSelectedDate.reduce((availableStartTimes: StartTimeBoundary[], t, i) => {
    const startDate = t.attributes.start;
    const lastIndex = findLastAdjacent(i, timeSlotsOnSelectedDate);
    const endDate =
      lastIndex !== i ? timeSlotsOnSelectedDate[lastIndex].attributes.end : t.attributes.end;

    const startLimit = isDateSameOrAfter(bookingStartDate, startDate)
      ? bookingStartDate
      : startDate;

    const endOfTimeSlotOrDay = isDateSameOrAfter(endDate, nextDayPlusBookingLength)
      ? nextDayPlusBookingLength
      : endDate;
    const endLimit = getStartOf(
      endOfTimeSlotOrDay,
      'minute',
      timeZone,
      -1 * (bookingLengthInMinutes || 60),
      'minutes'
    );

    const startTimes = getBoundaries(
      startLimit,
      endLimit,
      1,
      timeUnitConfig.timeUnit,
      timeZone,
      intl
    );
    const pickedTimestamps = availableStartTimes.map(t => t.timestamp);
    const uniqueStartTimes = startTimes.filter(t => !pickedTimestamps.includes(t.timestamp as any));
    return availableStartTimes.concat(uniqueStartTimes as any);
  }, []);
  return allStartTimes;
};

const getBookingEndTimeAsDate = (bookingStartTime: Date, bookingLengthInMinutes: number): Date => {
  const bookingEndTimeAsDate = new Date(
    bookingStartTime.getTime() + bookingLengthInMinutes * 60000
  );
  return bookingEndTimeAsDate;
};

interface GetAllTimeValuesParams {
  intl: IntlShape;
  timeZone: string;
  timeSlots: TimeSlot[];
  startDate: Date | null;
  selectedStartTime?: string | null;
  bookingLengthInMinutes?: number;
  startTimeInterval?: number;
  seatsEnabled: boolean;
}

const getAllTimeValues = (params: GetAllTimeValuesParams) => {
  const {
    intl,
    timeZone,
    timeSlots,
    startDate,
    selectedStartTime,
    bookingLengthInMinutes,
    startTimeInterval,
    seatsEnabled,
  } = params;
  const startTimes = selectedStartTime
    ? []
    : getAvailableStartTimes({
        intl,
        timeZone,
        bookingStart: startDate,
        timeSlotsOnSelectedDate: getTimeSlotsOnDate(timeSlots, startDate!, timeZone),
        bookingLengthInMinutes: bookingLengthInMinutes || 60,
        startTimeInterval: startTimeInterval || 60,
      });

  const startTime = selectedStartTime
    ? selectedStartTime
    : startTimes.length > 0 && startTimes[0] && startTimes[0].timestamp
    ? startTimes[0].timestamp
    : null;

  const startTimeAsDate = startTime ? timestampToDate(startTime) : null;
  const endTimeAsDate = startTimeAsDate
    ? getBookingEndTimeAsDate(startTimeAsDate, bookingLengthInMinutes || 60)
    : null;

  const selectedTimeSlotIndex = timeSlots?.findIndex(t =>
    startTimeAsDate ? isInRange(startTimeAsDate, t.attributes.start, t.attributes.end) : false
  );

  const selectedTimeSlot =
    selectedTimeSlotIndex >= 0 ? timeSlots[selectedTimeSlotIndex] : undefined;

  const findFirstAdjacent = (index: number): number => {
    const current = timeSlots[index];
    const previous = timeSlots[index - 1];
    return previous && isSameDate(current.attributes.start, previous.attributes.end)
      ? findFirstAdjacent(index - 1)
      : index;
  };

  const findMinimumAvailableSeats = (
    selectedEndTimeAsDateObject: Date | null,
    timeSlots: TimeSlot[],
    selectedTimeSlotIndex: number
  ): number | null => {
    const selectedTimeSlot = timeSlots[selectedTimeSlotIndex];
    if (!selectedTimeSlot) {
      return null;
    }

    const endTimeIsWithinSelected = selectedEndTimeAsDateObject
      ? isInRange(
          selectedEndTimeAsDateObject,
          selectedTimeSlot.attributes.start,
          selectedTimeSlot.attributes.end
        )
      : false;

    if (endTimeIsWithinSelected) {
      return selectedTimeSlot.attributes.seats;
    }

    const lastIndex = findLastAdjacent(selectedTimeSlotIndex, timeSlots);
    const relevantTimeSlots = timeSlots.slice(selectedTimeSlotIndex, lastIndex + 1);

    const minSeats = relevantTimeSlots.reduce((smallest, timeslot) => {
      const seats = timeslot.attributes.seats;
      const newSmallest = Math.min(smallest, seats);
      return newSmallest;
    }, 100);

    return minSeats;
  };

  const combineTimeSlots = (
    currentTimeSlotIndex: number,
    timeSlots: TimeSlot[],
    seatsEnabled: boolean
  ): TimeSlot | null => {
    if (currentTimeSlotIndex < 0 || !timeSlots || timeSlots.length === 0) {
      return null;
    }

    if (timeSlots.length === 1 || seatsEnabled === false) {
      return timeSlots[0];
    }
    const lastIndex = findLastAdjacent(currentTimeSlotIndex, timeSlots);
    const firstIndex = findFirstAdjacent(currentTimeSlotIndex);

    const smallestSeats = seatsEnabled
      ? findMinimumAvailableSeats(endTimeAsDate, timeSlots, currentTimeSlotIndex)
      : 1;

    const combinedTimeSlot: TimeSlot = {
      ...timeSlots[currentTimeSlotIndex],
      attributes: {
        ...timeSlots[currentTimeSlotIndex].attributes,
        start: timeSlots[firstIndex].attributes.start,
        end: timeSlots[lastIndex].attributes.end,
        seats: smallestSeats || 1,
      },
    };

    return combinedTimeSlot;
  };

  const combinedTimeSlot = combineTimeSlots(selectedTimeSlotIndex, timeSlots, seatsEnabled) || ({} as TimeSlot);

  const endTime = endTimeAsDate?.getTime().toString();
  const finalTimeSlots = seatsEnabled ? combinedTimeSlot : selectedTimeSlot;

  return { startTime, endTime, selectedTimeSlot: finalTimeSlots };
};

interface FetchMonthDataParams {
  date: Date;
  listingId: string;
  dayCountAvailableForBooking: number;
  timeZone: string;
  onFetchTimeSlots?: any;
  minDurationStartingInInterval: number;
}

const fetchMonthData = (params: FetchMonthDataParams): void => {
  const {
    date,
    listingId,
    dayCountAvailableForBooking,
    timeZone,
    onFetchTimeSlots,
    minDurationStartingInInterval,
  } = params;
  const endOfRangeDate = endOfRange(TODAY, dayCountAvailableForBooking, timeZone);

  if (isInRange(date, TODAY, endOfRangeDate) && onFetchTimeSlots) {
    const start = isDateSameOrAfter(TODAY, date) ? TODAY : date;
    const nextMonthDate = nextMonthFn(date, timeZone);
    const end = isDateSameOrAfter(nextMonthDate, endOfRangeDate)
      ? getStartOf(endOfRangeDate, 'day', timeZone)
      : nextMonthDate;

    const nextMonthEnd = getStartOf(
      nextMonthDate,
      'minute',
      timeZone,
      minDurationStartingInInterval,
      'minutes'
    );

    const options = {
      extraQueryParams: {
        intervalDuration: 'P1D',
        maxPerInterval: 1,
        minDurationStartingInInterval,
        perPage: 31,
        page: 1,
      },
    };

    onFetchTimeSlots(listingId, start, nextMonthEnd, timeZone, options);
  }
};

interface HandleMonthClickParams {
  currentMonth: Date;
  monthlyTimeSlots: MonthlyTimeSlots;
  dayCountAvailableForBooking: number;
  timeZone: string;
  listingId: string;
  onFetchTimeSlots?: any;
  minDurationStartingInInterval: number;
}

const handleMonthClick = (params: HandleMonthClickParams) => (monthFn: (d: Date, tz: string, offset?: number) => Date): void => {
  const {
    currentMonth,
    monthlyTimeSlots,
    dayCountAvailableForBooking,
    timeZone,
    listingId,
    onFetchTimeSlots,
    minDurationStartingInInterval,
  } = params;

  fetchMonthData({
    date: monthFn(currentMonth, timeZone, 2),
    listingId,
    dayCountAvailableForBooking,
    timeZone,
    onFetchTimeSlots: onFetchTimeSlots || (() => Promise.resolve([])),
    minDurationStartingInInterval
  });

  const monthId = monthIdString(currentMonth, timeZone);
  const currentMonthData = monthlyTimeSlots[monthId];
  if (currentMonthData && currentMonthData.fetchTimeSlotsError) {
    fetchMonthData({
      date: currentMonth,
      listingId,
      dayCountAvailableForBooking,
      timeZone,
      onFetchTimeSlots,
      minDurationStartingInInterval,
    });
  }
};

interface UpdateBookingFieldsParams {
  timeSlotsOnDate: TimeSlot[];
  monthlyTimeSlots: MonthlyTimeSlots;
  startDate: Date;
  timeZone: string;
  seatsEnabled: boolean;
  formApi: any;
  intl: IntlShape;
  bookingLengthInMinutes?: number;
  startTimeInterval?: number;
}

const updateBookingFieldsOnStartDateChange = (params: UpdateBookingFieldsParams) => {
  const {
    timeSlotsOnDate,
    monthlyTimeSlots,
    startDate,
    timeZone,
    seatsEnabled,
    formApi,
    intl,
    bookingLengthInMinutes,
    startTimeInterval,
  } = params;
  const timeSlotsOnSelectedDate = getTimeSlotsOnSelectedDate(
    timeSlotsOnDate,
    monthlyTimeSlots,
    startDate,
    timeZone,
    seatsEnabled,
    bookingLengthInMinutes
  );

  const { startTime, endTime } = getAllTimeValues({
    intl,
    timeZone,
    timeSlots: timeSlotsOnSelectedDate,
    startDate,
    selectedStartTime: null,
    bookingLengthInMinutes: bookingLengthInMinutes || 60,
    startTimeInterval: startTimeInterval || 60,
    seatsEnabled
  });
  formApi.batch(() => {
    formApi.change('bookingStartTime', startTime);
    formApi.change('bookingEndTime', endTime);
    if (seatsEnabled) {
      formApi.change('seats', 1);
    }
  });
  return { startTime, endTime };
};

interface OnBookingStartDateChangeProps {
  timeSlotsForDate?: TimeSlotsForDate | ((date: Date) => unknown[]);
  monthlyTimeSlots: MonthlyTimeSlots;
  timeZone: string;
  intl: IntlShape;
  form: any;
  handleFetchLineItems: (params: { values: any }) => void;
  seatsEnabled: boolean;
  listingId: string;
  onFetchTimeSlots?: any;
  startTimeInterval?: number;
  priceVariants: PriceVariant[];
  values: any;
}

const onBookingStartDateChange = (
  props: OnBookingStartDateChangeProps,
  setCurrentMonth: Dispatch<SetStateAction<Date>>
) => (value: { date: Date } | null) => {
  const {
    timeSlotsForDate,
    monthlyTimeSlots,
    timeZone,
    intl,
    form: formApi,
    handleFetchLineItems,
    seatsEnabled,
    listingId,
    onFetchTimeSlots,
    startTimeInterval,
    priceVariants,
    values,
  } = props;
  if (!value || !value.date) {
    formApi.batch(() => {
      formApi.change('bookingStartTime', null);
      formApi.change('bookingEndTime', null);
      if (seatsEnabled) {
        formApi.change('seats', 1);
      }
    });
    setCurrentMonth(getStartOf(TODAY, 'month', timeZone));

    return;
  }
  const priceVariantName = values.priceVariantName || null;
  const bookingLengthInMinutes = priceVariantName
    ? priceVariants.find(pv => pv.name === priceVariantName)?.bookingLengthInMinutes
    : priceVariants?.[0]?.bookingLengthInMinutes || 60;

  const startDate = timeOfDayFromLocalToTimeZone(value.date, timeZone);
  const nextDay = getStartOf(startDate, 'day', timeZone, 1, 'days');

  const timeUnit = (bookingTimeUnits as any)[startTimeInterval || 60]?.timeUnit || 'day';
  const nextBoundaryToday = findNextBoundary(TODAY, 1, timeUnit, timeZone);
  const nextBoundary = isToday(startDate, timeZone)
    ? nextBoundaryToday
    : findNextBoundary(startDate, 1, timeUnit, timeZone);
  const startLimit = isDateSameOrAfter(startDate, nextBoundaryToday) ? startDate : nextBoundary;
  const endLimit = getStartOf(nextDay, 'minute', timeZone, bookingLengthInMinutes, 'minutes');
  const cachedTimeSlotsForDate = (
    typeof timeSlotsForDate === 'function'
      ? timeSlotsForDate(startDate)
      : (timeSlotsForDate || {})[stringifyDateToISO8601(startDate, timeZone)]?.timeSlots || []
  ) as TimeSlot[];

  const commonParamsForUpdateBookingFields = {
    monthlyTimeSlots,
    startDate,
    timeZone,
    seatsEnabled,
    formApi,
    intl,
    bookingLengthInMinutes,
    startTimeInterval,
  };

  updateBookingFieldsOnStartDateChange({
    timeSlotsOnDate: cachedTimeSlotsForDate,
    ...commonParamsForUpdateBookingFields,
  });

  if (onFetchTimeSlots) {
    onFetchTimeSlots(listingId, startLimit, endLimit, timeZone, {
      useFetchTimeSlotsForDate: true,
    }).then((timeSlots: TimeSlot[]) => {
      const { startTime, endTime } = updateBookingFieldsOnStartDateChange({
        timeSlotsOnDate: timeSlots,
        ...commonParamsForUpdateBookingFields,
      });

      handleFetchLineItems({
        values: {
          priceVariantName: priceVariantName || undefined,
          bookingStartTime: startTime || undefined,
          bookingEndTime: endTime || undefined,
          seats: seatsEnabled ? 1 : undefined,
        },
      });
    });
  }
};

const onBookingStartTimeChange = (props: OnBookingStartDateChangeProps) => (value: string) => {
  const { form: formApi, handleFetchLineItems, seatsEnabled, priceVariants, values } = props;
  const priceVariantName = values.priceVariantName || null;
  const bookingLengthInMinutes = priceVariantName
    ? priceVariants.find(pv => pv.name === priceVariantName)?.bookingLengthInMinutes
    : priceVariants?.[0]?.bookingLengthInMinutes || 60;

  const endTime = getBookingEndTimeAsDate(
    new Date(Number.parseInt(value, 10)),
    bookingLengthInMinutes || 60
  );

  formApi.batch(() => {
    formApi.change('bookingEndTime', endTime.getTime().toString());
    if (seatsEnabled) {
      formApi.change('seats', 1);
    }
  });
  handleFetchLineItems({
    values: {
      priceVariantName: priceVariantName || undefined,
      bookingStartTime: value,
      bookingEndTime: endTime.getTime().toString(),
      seats: seatsEnabled ? 1 : undefined,
    },
  });
};

interface FieldHiddenProps {
  name: string;
  value?: string;
}

const FieldHidden: FC<FieldHiddenProps> = ({ name, value }) => {
  return (
    <Field id={name} name={name} type="hidden" className={css.unitTypeHidden}>
      {fieldRenderProps => <input {...(fieldRenderProps?.input as any)} value={value} />}
    </Field>
  );
};

export interface FieldDateAndTimeInputProps {
  rootClassName?: string;
  className?: string;
  formId?: string;
  disabled?: boolean;
  startDateInputProps: {
    label: string;
    placeholderText?: string;
  };
  values: any;
  listingId: string;
  startTimeInterval?: number;
  onFetchTimeSlots?: any;
  monthlyTimeSlots: MonthlyTimeSlots;
  timeSlotsForDate?: TimeSlotsForDate | ((date: Date) => unknown[]);
  minDurationStartingInInterval: number;
  onMonthChanged?: (monthId: string) => void;
  timeZone: string;
  setSeatsOptions: Dispatch<SetStateAction<number[]>>;
  seatsEnabled: boolean;
  priceVariants: PriceVariant[];
  intl: IntlShape;
  dayCountAvailableForBooking: number;
  form: any;
  pristine?: boolean;
  handleFetchLineItems: (params: { values: any }) => void;
}

/**
 * A component that provides a date and time input for Final Forms.
 */
const FieldDateAndTimeInput: FC<FieldDateAndTimeInputProps> = (props) => {
  const {
    rootClassName,
    className,
    formId,
    disabled = false,
    startDateInputProps,
    values,
    listingId,
    startTimeInterval,
    onFetchTimeSlots,
    monthlyTimeSlots,
    timeSlotsForDate = {},
    minDurationStartingInInterval,
    onMonthChanged,
    timeZone,
    setSeatsOptions,
    seatsEnabled,
    priceVariants,
    intl,
    dayCountAvailableForBooking,
    form,
    pristine = true,
    handleFetchLineItems,
  } = props;

  const classes = classNames(rootClassName || css.root, className);
  const priceVariantName = values.priceVariantName;
  const bookingLengthInMinutes =
    priceVariants?.length > 1
      ? priceVariants.find(pv => pv.name === priceVariantName)?.bookingLengthInMinutes
      : priceVariants?.[0]?.bookingLengthInMinutes || 60;

  const [currentMonth, setCurrentMonth] = useState(getStartOf(TODAY, 'month', timeZone));

  const pickerTimeSlots = getAllTimeSlots(monthlyTimeSlots, seatsEnabled);
  const monthId = monthIdString(currentMonth);
  const currentMonthInProgress = monthlyTimeSlots[monthId]?.fetchTimeSlotsInProgress;
  const nextMonthId = monthIdString(nextMonthFn(currentMonth, timeZone));
  const nextMonthInProgress = monthlyTimeSlots[nextMonthId]?.fetchTimeSlotsInProgress;

  const bookingStartDate = values.bookingStartDate?.date || null;
  const bookingStartTime = values.bookingStartTime || null;
  const bookingEndTime = values.bookingEndTime || null;

  const [startMonth, endMonth] = getMonthlyFetchRange(monthlyTimeSlots, timeZone);
  const options = { minDurationStartingInDay: minDurationStartingInInterval };
  const monthlyTimeSlotsData = timeSlotsPerDate(
    startMonth,
    endMonth,
    pickerTimeSlots,
    timeZone || '',
    options
  );

  const bookingStartIdString = stringifyDateToISO8601(bookingStartDate, timeZone);
  const timeSlotsOnSelectedDate = (
    typeof timeSlotsForDate === 'function'
      ? timeSlotsForDate(bookingStartDate)
      : (timeSlotsForDate || {})[bookingStartIdString]?.timeSlots || []
  ) as TimeSlot[];

  const timeSlotsOnDate = getTimeSlotsOnSelectedDate(
    timeSlotsOnSelectedDate,
    monthlyTimeSlots,
    bookingStartDate,
    timeZone,
    seatsEnabled,
    bookingLengthInMinutes
  );

  const availableStartTimes = getAvailableStartTimes({
    intl,
    timeZone,
    bookingStart: bookingStartDate,
    timeSlotsOnSelectedDate: timeSlotsOnDate,
    bookingLengthInMinutes: bookingLengthInMinutes || 60,
    startTimeInterval: startTimeInterval || 60,
  });

  const firstAvailableStartTime =
    availableStartTimes.length > 0 && availableStartTimes[0] && availableStartTimes[0].timestamp
      ? availableStartTimes[0].timestamp
      : null;

  const { selectedTimeSlot } = getAllTimeValues({
    intl,
    timeZone,
    timeSlots: timeSlotsOnDate,
    startDate: bookingStartDate,
    selectedStartTime: bookingStartTime || firstAvailableStartTime,
    bookingLengthInMinutes: bookingLengthInMinutes || 60,
    startTimeInterval: startTimeInterval || 60,
    seatsEnabled
  });

  const seatsOptions = selectedTimeSlot?.attributes?.seats
    ? Array.from({ length: selectedTimeSlot.attributes.seats }, (_, i) => i + 1)
    : [];

  useEffect(() => {
    if (onMonthChanged) {
      onMonthChanged(monthId);
    }
  }, [currentMonth, onMonthChanged, monthId]);

  useEffect(() => {
    if (
      appSettings.dev &&
      appSettings.verbose &&
      !currentMonthInProgress &&
      !nextMonthInProgress &&
      monthlyTimeSlots &&
      timeZone
    ) {
      const tz = timeZone;
      const nextMonth = nextMonthFn(currentMonth, tz);
      const options = { minDurationStartingInDay: minDurationStartingInInterval };
      const monthlyTimeSlotsData = timeSlotsPerDate(
        currentMonth,
        nextMonth,
        pickerTimeSlots,
        tz,
        options
      );
      const [startMonth, endMonth] = getMonthlyFetchRange(monthlyTimeSlots, tz);
      const lastFetchedMonth = new Date(endMonth.getTime() - 1);

      console.log(
        `Fetched months: ${monthIdString(startMonth, tz)} ... ${monthIdString(
          lastFetchedMonth,
          tz
        )}`,
        '\nTime slots for the current month:',
        monthlyTimeSlotsData
      );
    }
  }, [
    currentMonth,
    currentMonthInProgress,
    nextMonthInProgress,
    monthlyTimeSlots,
    timeZone,
    minDurationStartingInInterval,
    pickerTimeSlots,
  ]);

  useEffect(() => {
    setSeatsOptions(seatsOptions);
  }, [selectedTimeSlot?.attributes?.seats, setSeatsOptions]);

  const onMonthClick = handleMonthClick({
    currentMonth,
    monthlyTimeSlots,
    dayCountAvailableForBooking,
    timeZone,
    listingId,
    onFetchTimeSlots,
    minDurationStartingInInterval
  });

  const endOfAvailableRange = dayCountAvailableForBooking;
  const endOfAvailableRangeDate = getStartOf(TODAY, 'day', timeZone, endOfAvailableRange, 'days');
  const startOfAvailableRangeDate = getStartOf(TODAY, 'day', timeZone);

  const isOutsideRange = (day: Date): boolean => {
    const timeOfDay = timeOfDayFromLocalToTimeZone(day, timeZone);
    const dayInListingTZ = getStartOf(timeOfDay, 'day', timeZone);

    return (
      !isDateSameOrAfter(dayInListingTZ, startOfAvailableRangeDate) ||
      !isDateSameOrAfter(endOfAvailableRangeDate, dayInListingTZ)
    );
  };

  const isDayBlocked = (day: Date): boolean => {
    const dayInListingTZ = timeOfDayFromLocalToTimeZone(day, timeZone);
    const dateIdString = stringifyDateToISO8601(dayInListingTZ, timeZone);
    const timeSlotData = monthlyTimeSlotsData[dateIdString];
    return !timeSlotData?.hasAvailability;
  };

  let placeholderTime = getPlaceholder('08:00', timeZone, intl);

  const startOfToday = getStartOf(TODAY, 'day', timeZone);

  return (
    <div className={classes}>
      <div className={css.formRow}>
        <div className={classNames(css.field, css.startDate)}>
          <FieldSingleDatePicker
            className={css.fieldDatePicker}
            inputClassName={css.fieldDateInput}
            popupClassName={css.fieldDatePopup}
            disabled={disabled}
            showLabelAsDisabled={disabled}
            name="bookingStartDate"
            id={formId ? `${formId}.bookingStartDate` : 'bookingStartDate'}
            label={startDateInputProps.label}
            placeholderText={startDateInputProps.placeholderText}
            format={(v: any) =>
              v && v.date ? { date: timeOfDayFromTimeZoneToLocal(v.date, timeZone) } : v
            }
            parse={(v: any) =>
              v && v.date ? { date: timeOfDayFromLocalToTimeZone(v.date, timeZone) } : v
            }
            useMobileMargins
            validate={bookingDateRequired(
              intl.formatMessage({ id: 'BookingFixedDurationForm.requiredDate' })
            )}
            isDayBlocked={isDayBlocked}
            isOutsideRange={isOutsideRange}
            showPreviousMonthStepper={showPreviousMonthStepper(currentMonth, timeZone)}
            showNextMonthStepper={showNextMonthStepper(
              currentMonth,
              dayCountAvailableForBooking,
              timeZone
            )}
            onMonthChange={(date: Date) => {
              const localizedDate = timeOfDayFromLocalToTimeZone(date, timeZone);
              onMonthClick(localizedDate < currentMonth ? prevMonthFn : nextMonthFn);
              setCurrentMonth(localizedDate);
            }}
            onChange={onBookingStartDateChange(props, setCurrentMonth) as any}
            onClose={() => {
              setCurrentMonth(bookingStartDate || startOfToday);
            }}
            fallback={
              <div className={classNames(css.fieldDatePicker, { [css.disabled]: disabled })}>
                <label>{startDateInputProps.label}</label>
                <input
                  className={classNames(css.fieldDateInput, css.fieldDateInputFallback)}
                  placeholder={startDateInputProps.placeholderText}
                  disabled={disabled}
                />
              </div>
            }
          />
        </div>

        <div className={classNames(css.field, css.startTime)}>
          <FieldSelect
            name="bookingStartTime"
            id={formId ? `${formId}.bookingStartTime` : 'bookingStartTime'}
            className={bookingStartDate ? css.fieldSelect : css.fieldSelectDisabled}
            selectClassName={bookingStartDate ? css.select : css.selectDisabled}
            label={intl.formatMessage({ id: 'FieldDateAndTimeInput.startTime' })}
            disabled={!bookingStartDate}
            showLabelAsDisabled={!bookingStartDate}
          >
            {bookingStartDate ? (
              availableStartTimes.map(p => (
                <option key={p.timestamp} value={p.timestamp}>
                  {p.timeOfDay}
                </option>
              ))
            ) : (
              <option>{placeholderTime}</option>
            )}
          </FieldSelect>
          <FieldHidden name="bookingEndTime" value={bookingEndTime} />
        </div>
      </div>
    </div>
  );
};

export default FieldDateAndTimeInput;
