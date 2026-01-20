import React, { useState, useEffect, ReactNode, FC } from 'react';
import { Form as FinalForm, FormRenderProps } from 'react-final-form';
import classNames from 'classnames';

import appSettings from '../../../config/settings';
import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { required, bookingDatesRequired, composeValidators } from '../../../util/validators';
import {
  getStartOf,
  addTime,
  isSameDay,
  isDateSameOrAfter,
  isInRange,
  timeOfDayFromLocalToTimeZone,
  timeOfDayFromTimeZoneToLocal,
  monthIdString,
  parseDateFromISO8601,
  stringifyDateToISO8601,
} from '../../../util/dates';
import { LINE_ITEM_DAY } from '../../../util/types';
import { timeSlotsPerDate } from '../../../util/generators';
import { BOOKING_PROCESS_NAME } from '../../../transactions/transaction';
import type { UUID } from '../../../util/sdkLoader';

import { Form, PrimaryButton, FieldDateRangePicker, FieldSelect, H6 } from '../../../components';

import EstimatedCustomerBreakdownMaybe from '../EstimatedCustomerBreakdownMaybe';

import FetchLineItemsError from '../FetchLineItemsError/FetchLineItemsError';

import css from './BookingDatesForm.module.css';

const TODAY = new Date();

interface TimeSlot {
  attributes: {
    start: Date;
    end: Date;
    seats: number;
  };
}

interface MonthlyTimeSlots {
  [key: string]: {
    timeSlots?: TimeSlot[];
    fetchTimeSlotsInProgress?: boolean;
    fetchTimeSlotsError?: Error;
  };
}

interface PriceVariant {
  name: string;
  price?: any; // Money type from SDK
}

interface FormValues {
  bookingDates?: {
    startDate: Date;
    endDate: Date;
  };
  priceVariantName?: string;
  seats?: number;
}

interface LineItem {
  code: string;
  unitPrice?: any; // Money type from SDK
  quantity?: number;
  lineTotal?: any; // Money type from SDK
}

const nextMonthFn = (currentMoment: Date, timeZone: string, offset = 1): Date =>
  getStartOf(currentMoment, 'month', timeZone, offset, 'months');
const prevMonthFn = (currentMoment: Date, timeZone: string, offset = 1): Date =>
  getStartOf(currentMoment, 'month', timeZone, -1 * offset, 'months');
const endOfRange = (date: Date, dayCountAvailableForBooking: number, timeZone: string): Date =>
  getStartOf(date, 'day', timeZone, dayCountAvailableForBooking, 'days');

const getMonthStartInTimeZone = (monthId: string, timeZone: string): Date => {
  const month = parseDateFromISO8601(`${monthId}-01`, timeZone);
  return getStartOf(month, 'month', timeZone, 0, 'months');
};

const getExclusiveEndDate = (date: Date, timeZone: string): Date => {
  return getStartOf(date, 'day', timeZone, 1, 'days');
};
const getInclusiveEndDate = (date: Date, timeZone: string): Date => {
  return getStartOf(date, 'day', timeZone, -1, 'days');
};

const getMonthlyFetchRange = (monthlyTimeSlots: MonthlyTimeSlots, timeZone: string): [Date, Date] => {
  const monthStrings = Object.entries(monthlyTimeSlots).reduce<string[]>((picked, entry) => {
    return Array.isArray(entry[1].timeSlots) ? [...picked, entry[0]] : picked;
  }, []);
  const firstMonth = getMonthStartInTimeZone(monthStrings[0], timeZone);
  const lastMonth = getMonthStartInTimeZone(monthStrings[monthStrings.length - 1], timeZone);
  const exclusiveEndMonth = nextMonthFn(lastMonth, timeZone);
  return [firstMonth, exclusiveEndMonth];
};

const removeUnnecessaryBoundaries = (timeSlots: TimeSlot[]): TimeSlot[] => {
  return timeSlots.reduce((picked: TimeSlot[], ts: TimeSlot) => {
    const hasPicked = picked.length > 0;
    if (hasPicked) {
      const rest = picked.slice(0, -1);
      const lastPicked = picked.slice(-1)[0];

      const isBackToBack = lastPicked.attributes.end.getTime() === ts.attributes.start.getTime();
      const hasSameSeatsCount = lastPicked.attributes.seats === ts.attributes.seats;
      const createJoinedTimeSlot = (ts1: TimeSlot, ts2: TimeSlot): TimeSlot => ({
        ...ts1,
        attributes: { ...ts1.attributes, end: ts2.attributes.end },
      });
      return isBackToBack && hasSameSeatsCount
        ? [...rest, createJoinedTimeSlot(lastPicked, ts)]
        : [...picked, ts];
    }
    return [ts];
  }, []);
};

const getAllTimeSlots = (monthlyTimeSlots: MonthlyTimeSlots): TimeSlot[] => {
  const timeSlotsRaw = Object.values(monthlyTimeSlots).reduce<TimeSlot[]>((picked, mts) => {
    return [...picked, ...(mts.timeSlots || [])];
  }, []);
  return removeUnnecessaryBoundaries(timeSlotsRaw);
};

const isBlockedBetween = (
  allTimeSlots: TimeSlot[],
  timeZone: string
) => ([startDate, endDate]: [Date, Date]): boolean => {
  const localizedStartDay = timeOfDayFromLocalToTimeZone(startDate, timeZone);
  const localizedEndDay = timeOfDayFromLocalToTimeZone(endDate, timeZone);
  const foundTS = allTimeSlots.find(ts => {
    const timeSlotRange = [ts.attributes.start, ts.attributes.end];
    return isInRange(localizedStartDay, timeSlotRange[0], timeSlotRange[1], undefined, timeZone);
  });

  if (!foundTS) {
    return true;
  }

  const timeSlotRange = [foundTS.attributes.start, foundTS.attributes.end];
  const isExcludedEnd = isSameDay(localizedEndDay, timeSlotRange[1], timeZone);
  const isBlockedBetween = !(isInRange(localizedEndDay, timeSlotRange[0], timeSlotRange[1]) || isExcludedEnd);
  return isBlockedBetween;
};

const isOneBoundaryeSelected = (
  hasTimeSlots: boolean,
  startDate: Date | undefined,
  endDate: Date | undefined
): boolean => {
  const oneBoundarySelected = (startDate || endDate) && (!startDate || !endDate);
  return !!(hasTimeSlots && oneBoundarySelected);
};

const endDateToPickerDate = (unitType: string, endDate: Date | null, timeZone: string): Date | null => {
  const isValid = endDate instanceof Date;
  const isDaily = unitType === LINE_ITEM_DAY;

  if (!isValid) {
    return null;
  } else if (isDaily) {
    return getStartOf(endDate, 'day', timeZone, -1, 'days');
  } else {
    return endDate;
  }
};

const getBookableRange = (
  timeSlotData: { timeSlots: TimeSlot[] } | null,
  startOfAvailableRange: Date,
  endOfAvailableRange: Date
): [Date, Date] | [] => {
  if (!timeSlotData) {
    return [];
  }

  const timeSlotStart = timeSlotData?.timeSlots?.[0]?.attributes?.start;
  const timeSlotEnd = timeSlotData?.timeSlots?.[0]?.attributes?.end;
  const start = isDateSameOrAfter(startOfAvailableRange, timeSlotStart!)
    ? startOfAvailableRange
    : timeSlotStart!;
  const end = isDateSameOrAfter(endOfAvailableRange, timeSlotEnd!)
    ? timeSlotEnd!
    : endOfAvailableRange;
  return [start, end];
};

const isOutsideRangeFn = (
  allTimeSlots: TimeSlot[],
  monthlyTimeSlots: MonthlyTimeSlots,
  startDate: Date | undefined,
  endDate: Date | undefined,
  lineItemUnitType: string,
  dayCountAvailableForBooking: number,
  timeZone: string
) => {
  const endOfAvailableRange = dayCountAvailableForBooking;
  const endOfAvailableRangeDate = getStartOf(TODAY, 'day', timeZone, endOfAvailableRange, 'days');
  const startOfAvailableRangeDate = getStartOf(TODAY, 'day', timeZone);

  const [startMonth, endMonth] = getMonthlyFetchRange(monthlyTimeSlots, timeZone);
  const timeSlotsData = timeSlotsPerDate(startMonth, endMonth, allTimeSlots, timeZone);

  const oneBoundarySelected = isOneBoundaryeSelected(!!monthlyTimeSlots, startDate, endDate);
  const inclusiveEndDateMaybe = endDate ? getInclusiveEndDate(endDate, timeZone) : endDate;
  const boundary = startDate || inclusiveEndDateMaybe;
  const timeSlotData = oneBoundarySelected
    ? timeSlotsData[stringifyDateToISO8601(boundary!, timeZone)]
    : null;
  const bookableRange = getBookableRange(
    timeSlotData,
    startOfAvailableRangeDate,
    endOfAvailableRangeDate
  );

  const [rangeStart, rangeEnd] =
    bookableRange.length === 2
      ? bookableRange
      : [startOfAvailableRangeDate, endOfAvailableRangeDate];

  return (day: Date): boolean => {
    const timeOfDay = timeOfDayFromLocalToTimeZone(day, timeZone);
    const dayInListingTZ = getStartOf(timeOfDay, 'day', timeZone);

    const lastDayToEndBooking = endDateToPickerDate(lineItemUnitType, rangeEnd, timeZone);

    return (
      !isDateSameOrAfter(dayInListingTZ, rangeStart!) ||
      !isDateSameOrAfter(lastDayToEndBooking!, dayInListingTZ)
    );
  };
};

interface IsDayBlockedParams {
  allTimeSlots: TimeSlot[];
  monthlyTimeSlots: MonthlyTimeSlots;
  isDaily: boolean;
  startDate: Date | undefined;
  endDate: Date | undefined;
  timeZone: string;
}

const isDayBlockedFn = (params: IsDayBlockedParams) => {
  const { allTimeSlots, monthlyTimeSlots, isDaily, startDate, endDate, timeZone } = params || {};

  const [startMonth, endMonth] = getMonthlyFetchRange(monthlyTimeSlots, timeZone);
  const timeSlotsData = timeSlotsPerDate(startMonth, endMonth, allTimeSlots, timeZone);

  return (day: Date): boolean => {
    const localizedDay = timeOfDayFromLocalToTimeZone(day, timeZone);
    const dayInListingTZ = getStartOf(localizedDay, 'day', timeZone);

    const dayIdString = stringifyDateToISO8601(dayInListingTZ, timeZone);
    const hasAvailabilityOnDay = timeSlotsData[dayIdString]?.hasAvailability === true;

    if (!isDaily && startDate) {
      const startDateIdString = stringifyDateToISO8601(startDate, timeZone);
      const startDateTimeSlotsData = timeSlotsData[startDateIdString];
      const startDateTimeSlot =
        startDateTimeSlotsData == null ? true : startDateTimeSlotsData?.timeSlots?.[0];
      const { start, end } = (startDateTimeSlot as any)?.attributes || {};
      const hasAvailability =
        startDate && endDate
          ? hasAvailabilityOnDay
          : isInRange(dayInListingTZ, start!, end!, 'day', timeZone);
      const timeSlotEndsOnThisDay = end && isSameDay(dayInListingTZ, end, timeZone);

      return !(hasAvailability || timeSlotEndsOnThisDay);
    }

    return !hasAvailabilityOnDay;
  };
};

const fetchMonthData = (
  date: Date,
  listingId: string,
  dayCountAvailableForBooking: number,
  timeZone: string,
  onFetchTimeSlots?: (listingId: string, start: Date, end: Date, timeZone: string) => void
): void => {
  const endOfRangeDate = endOfRange(TODAY, dayCountAvailableForBooking, timeZone);

  if (isInRange(date, TODAY, endOfRangeDate) && onFetchTimeSlots) {
    const start = isDateSameOrAfter(TODAY, date) ? TODAY : date;
    const nextMonthDate = nextMonthFn(date, timeZone);
    const end = isDateSameOrAfter(nextMonthDate, endOfRangeDate)
      ? getStartOf(endOfRangeDate, 'day', timeZone)
      : nextMonthDate;

    onFetchTimeSlots(listingId, start, end, timeZone);
  }
};

const handleMonthClick = (
  currentMonth: Date,
  monthlyTimeSlots: MonthlyTimeSlots,
  dayCountAvailableForBooking: number,
  timeZone: string,
  listingId: string,
  onFetchTimeSlots?: (listingId: string, start: Date, end: Date, timeZone: string) => void
) => (monthFn: (d: Date, tz: string, offset?: number) => Date): void => {
  fetchMonthData(
    monthFn(currentMonth, timeZone, 2),
    listingId,
    dayCountAvailableForBooking,
    timeZone,
    onFetchTimeSlots
  );

  const monthId = monthIdString(currentMonth, timeZone);
  const currentMonthData = monthlyTimeSlots[monthId];
  if (currentMonthData && currentMonthData.fetchTimeSlotsError) {
    fetchMonthData(
      currentMonth,
      listingId,
      dayCountAvailableForBooking,
      timeZone,
      onFetchTimeSlots
    );
  }
};

const calculateLineItems = (
  listingId: string,
  isOwnListing: boolean,
  fetchLineItemsInProgress: boolean,
  onFetchTransactionLineItems: (params: {
    orderData: {
      bookingStart?: Date;
      bookingEnd?: Date;
      seats?: number;
      priceVariantName?: string;
    };
    listingId: string;
    isOwnListing: boolean;
  }) => void,
  seatsEnabled: boolean
) => (formValues: { values?: FormValues }): void => {
  const { startDate, endDate, priceVariantName, seats } = (formValues?.values as any) || {};

  const priceVariantMaybe = priceVariantName ? { priceVariantName } : {};
  const seatCount = seats ? parseInt(seats, 10) : 1;

  const orderData = {
    bookingStart: startDate,
    bookingEnd: endDate,
    ...priceVariantMaybe,
    ...(seatsEnabled && { seats: seatCount }),
  };

  if (startDate && endDate && !fetchLineItemsInProgress) {
    onFetchTransactionLineItems({
      orderData,
      listingId,
      isOwnListing,
    });
  }
};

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

const getStartAndEndOnTimeZone = (
  startDate: Date | undefined,
  endDate: Date | undefined,
  isDaily: boolean,
  timeZone: string
) => {
  const parsedStart = startDate
    ? getStartOf(timeOfDayFromLocalToTimeZone(startDate, timeZone), 'day', timeZone)
    : startDate;

  const parsedEnd = endDate
    ? getStartOf(timeOfDayFromLocalToTimeZone(endDate, timeZone), 'day', timeZone)
    : endDate;

  const endDateForAPI = parsedEnd && isDaily ? getExclusiveEndDate(parsedEnd, timeZone) : parsedEnd;

  return { startDate: parsedStart, endDate: endDateForAPI };
};

const filterTimeSlotsByDate = (
  allTimeSlots: TimeSlot[],
  startDate: Date,
  endDate: Date
): TimeSlot[] => {
  return Object.values(allTimeSlots).filter(
    ({ attributes: { start, end } }) =>
      (start < startDate && end > startDate) ||
      (start >= startDate && end <= endDate) ||
      (start < endDate && end > endDate)
  );
};

const findMinSeatsTimeSlot = (
  timeSlots: TimeSlot[]
): { seats: number } | null => {
  return timeSlots.reduce((minSeatsSlot, timeSlot) => {
    const { seats } = (timeSlot.attributes as any);
    return !minSeatsSlot || seats < minSeatsSlot.seats ? (timeSlot.attributes as any) : minSeatsSlot;
  }, null as any);
};

const getMinSeatsOptions = (
  allTimeSlots: TimeSlot[],
  startDate: Date | undefined,
  endDate: Date | undefined
): number[] => {
  if (!startDate || !endDate) {
    return [];
  }
  const filteredTimeSlots = filterTimeSlotsByDate(allTimeSlots, startDate, endDate);
  const minSeatsSlot = findMinSeatsTimeSlot(filteredTimeSlots);

  const maxOptions = 100;
  return minSeatsSlot
    ? Array.from({ length: Math.min(minSeatsSlot.seats, maxOptions) }, (_, i) => i + 1)
    : [];
};

const areConsecutiveTimeSlots = (timeSlotA: TimeSlot, timeSlotB: TimeSlot): boolean =>
  new Date(timeSlotA.attributes.end).getTime() === new Date(timeSlotB.attributes.start).getTime();

const findIndexOfFirstConsecutiveTimeSlot = (timeSlots: TimeSlot[], index: number): number =>
  index > 0 && areConsecutiveTimeSlots(timeSlots[index - 1], timeSlots[index])
    ? findIndexOfFirstConsecutiveTimeSlot(timeSlots, index - 1)
    : index;

const findIndexOfLastConsecutiveTimeSlot = (timeSlots: TimeSlot[], index: number): number =>
  index < timeSlots.length - 1 && areConsecutiveTimeSlots(timeSlots[index], timeSlots[index + 1])
    ? findIndexOfLastConsecutiveTimeSlot(timeSlots, index + 1)
    : index;

const combineConsecutiveTimeSlots = (slots: TimeSlot[], startDate: Date): TimeSlot[] => {
  if (!slots || !Array.isArray(slots)) return [];
  const startIndex = slots.findIndex(({ attributes }) => {
    const { start, end } = attributes;
    const startTime = new Date(start).getTime();
    const endTime = new Date(end).getTime();
    return startDate.getTime() >= startTime && startDate.getTime() < endTime;
  });

  if (startIndex === -1) return [];

  const indexOfFirstTimeSlot = findIndexOfFirstConsecutiveTimeSlot(slots, startIndex);
  const indexOfLastTimeSlot = findIndexOfLastConsecutiveTimeSlot(slots, startIndex);

  const combinedSlot: TimeSlot = {
    ...slots[indexOfFirstTimeSlot],
    attributes: {
      ...slots[indexOfFirstTimeSlot].attributes,
      start: slots[indexOfFirstTimeSlot].attributes.start,
      end: slots[indexOfLastTimeSlot].attributes.end,
    },
  };

  return [combinedSlot];
};

const onPriceVariantChange = (props: { form: { batch: (fn: () => void) => void; change: (field: string, value: any) => void }; seatsEnabled?: boolean }) => (value: string) => {
  const { form: formApi, seatsEnabled } = props;

  formApi.batch(() => {
    formApi.change('bookingDates', null);
    if (seatsEnabled) {
      formApi.change('seats', 1);
    }
  });
};

export interface BookingDatesFormProps {
  rootClassName?: string;
  className?: string;
  price: any; // Money type from SDK
  listingId: string;
  isOwnListing: boolean;
  lineItemUnitType?: string;
  monthlyTimeSlots: MonthlyTimeSlots;
  onFetchTimeSlots?: (listingId: string, start: Date, end: Date, timeZone: string) => void;
  lineItems?: LineItem[];
  fetchLineItemsInProgress: boolean;
  fetchLineItemsError?: Error;
  onFetchTransactionLineItems: (params: {
    orderData: {
      bookingStart?: Date;
      bookingEnd?: Date;
      seats?: number;
      priceVariantName?: string;
    };
    listingId: string;
    isOwnListing: boolean;
  }) => void;
  timeZone: string;
  marketplaceName: string;
  dayCountAvailableForBooking: number;
  startDatePlaceholder?: string;
  endDatePlaceholder?: string;
  formId?: string;
  payoutDetailsWarning?: ReactNode;
  finePrintComponent?: FC<{ payoutDetailsWarning?: ReactNode; isOwnListing: boolean }>;
  onMonthChanged?: (monthId: string) => void;
  seatsEnabled?: boolean;
  isPriceVariationsInUse?: boolean;
  priceVariants?: PriceVariant[];
  priceVariantFieldComponent?: FC<{
    priceVariants: PriceVariant[];
    priceVariantName?: string;
    onPriceVariantChange: (value: string) => void;
    disabled?: boolean;
  }>;
  preselectedPriceVariant?: PriceVariant;
  isPublishedListing?: boolean;
  onSubmit?: (values: FormValues) => void;
}

/**
 * A form for selecting booking dates.
 */
export const BookingDatesForm: FC<BookingDatesFormProps> = (props) => {
  const {
    rootClassName,
    className,
    price: unitPrice,
    listingId,
    isOwnListing,
    fetchLineItemsInProgress,
    onFetchTransactionLineItems,
    timeZone,
    dayCountAvailableForBooking,
    marketplaceName,
    payoutDetailsWarning,
    monthlyTimeSlots,
    onMonthChanged,
    seatsEnabled = false,
    isPriceVariationsInUse = false,
    priceVariants = [],
    priceVariantFieldComponent: PriceVariantFieldComponent,
    preselectedPriceVariant,
    isPublishedListing = true,
    onSubmit,
    ...rest
  } = props;
  const intl = useIntl();
  const [currentMonth, setCurrentMonth] = useState(getStartOf(TODAY, 'month', timeZone));
  const initialValuesMaybe =
    priceVariants.length > 1 && preselectedPriceVariant
      ? { initialValues: { priceVariantName: preselectedPriceVariant?.name } }
      : priceVariants.length === 1
      ? { initialValues: { priceVariantName: priceVariants?.[0]?.name } }
      : {};

  const allTimeSlots = getAllTimeSlots(monthlyTimeSlots);
  const monthId = monthIdString(currentMonth);
  const currentMonthInProgress = monthlyTimeSlots[monthId]?.fetchTimeSlotsInProgress;
  const nextMonthId = monthIdString(nextMonthFn(currentMonth, timeZone));
  const nextMonthInProgress = monthlyTimeSlots[nextMonthId]?.fetchTimeSlotsInProgress;

  useEffect(() => {
    if (onMonthChanged) {
      onMonthChanged(monthId);
    }
  }, [currentMonth, onMonthChanged]);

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
      const timeSlotsData = timeSlotsPerDate(currentMonth, nextMonth, allTimeSlots, tz);
      const [startMonth, endMonth] = getMonthlyFetchRange(monthlyTimeSlots, tz);
      const lastFetchedMonth = new Date(endMonth.getTime() - 1);
      console.log(monthIdString(lastFetchedMonth, tz));

      console.log(
        `Fetched months: ${monthIdString(startMonth, tz)} ... ${monthIdString(
          lastFetchedMonth,
          tz
        )}`,
        '\nTime slots for the current month:',
        timeSlotsData
      );
    }
  }, [currentMonth, currentMonthInProgress, nextMonthInProgress, timeZone, monthlyTimeSlots, allTimeSlots]);

  const classes = classNames(rootClassName || css.root, className);

  const onHandleFetchLineItems = calculateLineItems(
    listingId,
    isOwnListing,
    fetchLineItemsInProgress,
    onFetchTransactionLineItems,
    seatsEnabled
  );

  return (
    <FinalForm
      {...initialValuesMaybe}
      {...rest}
      unitPrice={unitPrice}
      onSubmit={() => {}}
      render={(formRenderProps: any) => {
        const {
          endDatePlaceholder,
          startDatePlaceholder,
          formId = 'BookingDatesForm',
          handleSubmit,
          lineItemUnitType,
          values,
          lineItems,
          fetchLineItemsError,
          onFetchTimeSlots,
          form: formApi,
          finePrintComponent: FinePrint,
        } = formRenderProps;
        const { startDate, endDate } = values?.bookingDates ? values.bookingDates : { startDate: undefined, endDate: undefined };
        const priceVariantName = values?.priceVariantName || null;

        const startDateErrorMessage = intl.formatMessage({
          id: 'FieldDateRangeInput.invalidStartDate',
        });
        const endDateErrorMessage = intl.formatMessage({
          id: 'FieldDateRangeInput.invalidEndDate',
        });

        const breakdownData =
          startDate && endDate
            ? {
                startDate,
                endDate,
              }
            : null;
        const showEstimatedBreakdown =
          breakdownData && lineItems && !fetchLineItemsInProgress && !fetchLineItemsError;

        const dateFormatOptions: Intl.DateTimeFormatOptions = {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        };

        const startOfToday = getStartOf(TODAY, 'day', timeZone);
        const tomorrow = addTime(startOfToday, 1, 'days');
        const startDatePlaceholderText =
          startDatePlaceholder || intl.formatDate(startOfToday, dateFormatOptions);
        const endDatePlaceholderText =
          endDatePlaceholder || intl.formatDate(tomorrow, dateFormatOptions);

        const relevantTimeSlots =
          startDate && !endDate
            ? combineConsecutiveTimeSlots(allTimeSlots, startDate)
            : allTimeSlots;

        const onMonthClick = handleMonthClick(
          currentMonth,
          monthlyTimeSlots,
          dayCountAvailableForBooking,
          timeZone,
          listingId,
          onFetchTimeSlots
        );
        const isDayBlocked = isDayBlockedFn({
          allTimeSlots: relevantTimeSlots,
          monthlyTimeSlots,
          isDaily: lineItemUnitType === LINE_ITEM_DAY,
          startDate,
          endDate,
          timeZone,
        });
        const isOutsideRange = isOutsideRangeFn(
          relevantTimeSlots,
          monthlyTimeSlots,
          startDate,
          endDate,
          lineItemUnitType || '',
          dayCountAvailableForBooking,
          timeZone
        );

        const seatsOptions = getMinSeatsOptions(
          relevantTimeSlots,
          values?.bookingDates?.startDate,
          values?.bookingDates?.endDate
        );

        const isDaily = lineItemUnitType === LINE_ITEM_DAY;
        const submitDisabled = isPriceVariationsInUse && !isPublishedListing;

        return (
          <Form onSubmit={handleSubmit} className={classes} enforcePagePreloadFor="CheckoutPage">
            {PriceVariantFieldComponent ? (
              <PriceVariantFieldComponent
                priceVariants={priceVariants}
                priceVariantName={priceVariantName || undefined}
                onPriceVariantChange={onPriceVariantChange(formRenderProps as any)}
                disabled={!isPublishedListing}
              />
            ) : null}

            <FieldDateRangePicker
              className={css.bookingDates}
              isDaily={isDaily}
              startDateId={`${formId}.bookingStartDate`}
              startDateLabel={intl.formatMessage({
                id: 'BookingDatesForm.bookingStartTitle',
              })}
              startDatePlaceholderText={startDatePlaceholderText}
              endDateId={`${formId}.bookingEndDate`}
              endDateLabel={intl.formatMessage({
                id: 'BookingDatesForm.bookingEndTitle',
              })}
              endDatePlaceholderText={endDatePlaceholderText}
              format={(v: any) => {
                const { startDate, endDate } = v || {};
                const formattedStart = startDate
                  ? timeOfDayFromTimeZoneToLocal(startDate, timeZone)
                  : startDate;
                const endDateForPicker =
                  isDaily && endDate ? getInclusiveEndDate(endDate, timeZone) : endDate;
                const formattedEnd = endDateForPicker
                  ? timeOfDayFromTimeZoneToLocal(endDateForPicker, timeZone)
                  : endDateForPicker;
                return v ? { startDate: formattedStart, endDate: formattedEnd } : v;
              }}
              parse={(v: any) => {
                const { startDate, endDate } = v || {};
                return v ? getStartAndEndOnTimeZone(startDate, endDate, isDaily, timeZone) : v;
              }}
              useMobileMargins
              validate={composeValidators(
                required(
                  intl.formatMessage({
                    id: 'BookingDatesForm.requiredDate',
                  })
                ),
                bookingDatesRequired(startDateErrorMessage, endDateErrorMessage)
              )}
              isDayBlocked={isDayBlocked}
              isOutsideRange={isOutsideRange}
              isBlockedBetween={isBlockedBetween(relevantTimeSlots, timeZone)}
              disabled={fetchLineItemsInProgress || (priceVariants.length > 0 && !priceVariantName)}
              showLabelAsDisabled={priceVariants.length > 0 && !priceVariantName}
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
              onClose={() => {
                setCurrentMonth(startDate || endDate || startOfToday);
              }}
              onChange={(values: any) => {
                const { startDate: startDateFromValues, endDate: endDateFromValues } = values || {};
                const timeZoneDates = (values && startDateFromValues && endDateFromValues)
                  ? getStartAndEndOnTimeZone(
                      startDateFromValues,
                      endDateFromValues,
                      isDaily,
                      timeZone
                    )
                  : { startDate: undefined, endDate: undefined };
                const { startDate, endDate } = timeZoneDates;
                if (seatsEnabled) {
                  formApi.change('seats', 1);
                }
                onHandleFetchLineItems({
                  values: {
                    priceVariantName: priceVariantName || undefined,
                    bookingDates: startDate && endDate ? { startDate, endDate } : undefined,
                    seats: seatsEnabled ? 1 : undefined,
                  } as any,
                });
              }}
            />

            {seatsEnabled ? (
              <FieldSelect
                name="seats"
                id="seats"
                label={intl.formatMessage({ id: 'BookingDatesForm.seatsTitle' })}
                disabled={!(startDate && endDate)}
                showLabelAsDisabled={!(startDate && endDate)}
                className={css.fieldSeats}
              >
                <option disabled value="">
                  {intl.formatMessage({ id: 'BookingDatesForm.seatsPlaceholder' })}
                </option>
                {seatsOptions.map(s => (
                  <option value={s} key={s}>
                    {s}
                  </option>
                ))}
              </FieldSelect>
            ) : null}

            {showEstimatedBreakdown ? (
              <div className={css.priceBreakdownContainer}>
                <H6 as="h3" className={css.bookingBreakdownTitle}>
                  <FormattedMessage id="BookingDatesForm.priceBreakdownTitle" />
                </H6>
                <hr className={css.totalDivider} />
                <EstimatedCustomerBreakdownMaybe
                  breakdownData={breakdownData}
                  lineItems={lineItems as any}
                  timeZone={timeZone}
                  currency={(unitPrice as any).currency}
                  marketplaceName={marketplaceName}
                  processName={BOOKING_PROCESS_NAME}
                />
              </div>
            ) : null}
            <FetchLineItemsError error={fetchLineItemsError} />

            <div className={css.submitButton}>
              <PrimaryButton
                type="submit"
                inProgress={fetchLineItemsInProgress}
                disabled={submitDisabled}
              >
                <FormattedMessage id="BookingDatesForm.requestToBook" />
              </PrimaryButton>
            </div>
            {FinePrint && <FinePrint payoutDetailsWarning={payoutDetailsWarning} isOwnListing={isOwnListing} />}
          </Form>
        );
      }}
    />
  );
};

export default BookingDatesForm;
