// @ts-ignore - moment-timezone minified build doesn't have type declarations
import moment from 'moment-timezone/builds/moment-timezone-with-data-10-year-range.min';
import 'moment-timezone';
import { Moment } from 'moment';

// Extend Moment type to include custom function
declare module 'moment' {
  interface Moment {
    startOfMinuteBasedInterval(unitCount: number): Moment;
  }

  interface MomentTimezone {
    (date: Date, timeZone: string): Moment;
  }
}

/**
 * Input names for the DateRangePicker from DatePicker.
 */
export const START_DATE = 'startDate';
export const END_DATE = 'endDate';

/**
 * Time unit configurations.
 * These contain custom time units as well as the time units that moment.js supports.
 */
export const bookingTimeUnits = {
  day: { timeUnit: 'day', isCustom: false },
  // The unity type 'night' is handled by 'day' unit, when working with moment.js
  night: { timeUnit: 'day', isCustom: false },
  hour: {
    timeUnit: 'hour',
    timeUnitInMinutes: 60,
    isCustom: false,
  },
  halfHour: {
    timeUnit: 'halfHour',
    timeUnitInMinutes: 30,
    isCustom: true,
  },
  quarterHour: {
    timeUnit: 'quarterHour',
    timeUnitInMinutes: 15,
    isCustom: true,
  },
};

export type TimeUnit = keyof typeof bookingTimeUnits;
export type BookingTimeUnitConfig = typeof bookingTimeUnits[TimeUnit];

/**
 * Rounding function for moment.js. Rounds a moment instance
 * to the start of the specified duration in minutes.
 *
 * Note 1: working with other time units (like 'day') would require handling time zones
 *        and DST changes.
 *
 * Note 2: moment uses the previously set time zone for UTC offset.
 *         The same thing could be done without the moment library,
 *         but you'd need to check the UTC offset on every adjustment to the time.
 *         https://stackoverflow.com/a/74377652
 *
 * @example
 * moment('2025-02-06T10:33:00.000Z').tz('Etc/UTC').startOfDuration(30).toISOString()
 * // => 2025-02-06T10:30:00.000Z
 *
 * @example
 * moment('2025-02-06T10:48:00.000Z').tz('Etc/UTC').startOfDuration(15).toISOString()
 * // => 2025-02-06T10:45:00.000Z
 *
 * @param unitCount the number of units in the duration
 * @returns Moment rounded to the start of the specified duration interval
 */
moment.fn.startOfMinuteBasedInterval = function (unitCount: number): Moment {
  const durationInMs = moment.duration(unitCount, 'minutes').asMilliseconds();

  // Calculate the number of durations since 1970-01-01 00:00:00
  const durationCount = Math.floor(this.valueOf() / durationInMs);
  // Return a moment that is rounded to the start of the previous whole number of durations
  return moment(durationCount * durationInMs);
};

/**
 * Check if the browser's DateTimeFormat API supports time zones.
 *
 * @returns true if the browser returns current time zone.
 */
export const isTimeZoneSupported = (): boolean => {
  if (!Intl || typeof Intl === 'undefined' || typeof Intl.DateTimeFormat === 'undefined') {
    return false;
  }

  const dtf = new Intl.DateTimeFormat();
  if (typeof dtf === 'undefined' || typeof dtf.resolvedOptions === 'undefined') {
    return false;
  }

  // TODO: Chrome and Firefox seem to have issues on macOS Sonoma, when populating timeZone on Intl API
  // https://bugs.chromium.org/p/chromium/issues/detail?id=1487920
  // https://bugzilla.mozilla.org/show_bug.cgi?id=1856428
  // Note: we might remove this, when the bugs have been resolved on those browsers
  if (!dtf.resolvedOptions().timeZone && isValidTimeZone('Europe/Helsinki')) {
    console.error(`Time zone was undefined (new Intl.DateTimeFormat().resolvedOptions().timeZone).
    This might cause problems for date and duration calculation on this browser.`);
    return true;
  }

  return !!dtf.resolvedOptions().timeZone;
};

/**
 * Detect the default timezone of user's browser.
 * This function can only be called from client side.
 * I.e. server-side rendering doesn't make sense - it would not return user's timezone.
 *
 * @returns string containing IANA timezone key (e.g. 'Europe/Helsinki')
 */
export const getDefaultTimeZoneOnBrowser = (): string => {
  if (typeof window === 'undefined') {
    throw new Error(
      'Utility function: getDefaultTimeZoneOnBrowser() should be called on client-side only.'
    );
  }

  if (isTimeZoneSupported()) {
    const dtf = new Intl.DateTimeFormat();
    const currentTimeZone = dtf.resolvedOptions().timeZone;
    if (currentTimeZone) {
      return currentTimeZone;
    }
  }

  console.error(
    'Utility function: getDefaultTimeZoneOnBrowser() was not able to detect time zone.'
  );
  return 'Etc/UTC';
};

/**
 * Check if the given time zone key is valid.
 *
 * @param timeZone time zone id, see:
 *   https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
 *
 * @returns true if the browser recognizes the key.
 */
export const isValidTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format();
    return true;
  } catch (e) {
    return false;
  }
};

/**
 * Return the names of the time zones according to IANA timezone db.
 *
 * @param relevantZonesRegExp is pattern to filter returned time zones.
 *
 * @returns an array of relevant time zones.
 */
export const getTimeZoneNames = (relevantZonesRegExp?: RegExp): string[] => {
  const allTimeZones = moment.tz.names();
  return relevantZonesRegExp ? allTimeZones.filter((z: string) => relevantZonesRegExp.test(z)) : allTimeZones;
};

/**
 * Check if the given date is in Daylight Saving Time (DST) for the given time zone.
 *
 * @param date
 * @param timeZone IANA time zone key
 * @returns true if the given date is in DST for the given time zone
 */
export const isDST = (date: Date, timeZone: string): boolean => {
  const dateMoment = moment.tz(date, timeZone);
  return dateMoment.isDST();
};

/**
 * Check that the given parameter is a Date object.
 *
 * @param d object that should be a Date.
 *
 * @returns true if given parameter is a Date object.
 */
export const isDate = (d: unknown): d is Date => {
  return d instanceof Date && Object.prototype.toString.call(d) === '[object Date]' && !Number.isNaN(d.getTime());
};

/**
 * Check if the given parameters represent the same Date value (timestamps are compared)
 *
 * @param a first param that should be a Date and it should have same timestamp as second param.
 * @param b second param that should be a Date and it should have same timestamp as second param.
 *
 * @returns true if given parameters have the same timestamp.
 */
export const isSameDate = (a: unknown, b: unknown): boolean => {
  return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
};

/**
 * Compare is dateA is after dateB
 *
 * @param dateA date instance
 * @param dateB date instance
 *
 * @returns true if dateA is after dateB
 */
export const isAfterDate = (dateA: Date, dateB: Date): boolean => {
  return moment(dateA).isAfter(moment(dateB));
};

/**
 * Compare is dateA is after dateB
 *
 * @param dateA date instance
 * @param dateB date instance
 *
 * @returns true if dateA is after dateB
 */
export const isDateSameOrAfter = (dateA: Date, dateB: Date): boolean => {
  return moment(dateA).isSameOrAfter(moment(dateB));
};

/**
 * Check that the given dates are pointing to the same day.
 *
 * @param date1 first date object
 * @param date2 second date object
 * @param timeZone (if omitted local time zone is used)
 *
 * @returns true if Date objects are pointing to the same day on given time zone.
 */
export const isSameDay = (date1: Date, date2: Date, timeZone?: string): boolean => {
  const d1 = timeZone ? moment(date1).tz(timeZone) : moment(date1);
  const d2 = timeZone ? moment(date2).tz(timeZone) : moment(date2);
  return d1.isSame(d2, 'day');
};

/**
 * Check if the date is in the given range, start and end included.
 * @param date to be checked
 * @param start start of the range
 * @param end end of the range
 * @param timeUnit scope of the range, e.g. 'day', 'hour', 'minute', can be also null
 * @param timeZone
 *
 * @returns is date in range
 */
export const isInRange = (
  date: Date,
  start: Date,
  end: Date,
  timeUnit?: string,
  timeZone?: string
): boolean => {
  const dateMoment = timeZone ? moment(date).tz(timeZone) : moment(date);
  // Range usually ends with 00:00, and with day timeUnit,
  // this means that exclusive end is wrongly taken into range.
  // Note about timeUnit with isBetween: in the event that the from and to parameters are the same,
  // but the inclusivity parameters are different, false will preside.
  // aka moment('2016-10-30').isBetween('2016-10-30', '2016-10-30', undefined, '(]'); //false
  // => we need to use []
  const millisecondBeforeEndTime = new Date(end.getTime() - 1);
  return dateMoment.isBetween(start, millisecondBeforeEndTime, timeUnit, '[]');
};

/**
 * Checks if time-range contains a day (moment)
 * Returns true if the day is inside the range or if the time-range
 * starts or ends between start and end of the day.
 *
 * By default DatePicker handles dates in the browser's timezone so
 * we need to convert the value `day` to given timezone before comparing it
 * to time-range.
 *
 * This is used with isDayBlocked in DatePicker
 *
 * @param dayMoment to be checked
 * @param start start of the range
 * @param end end of the range
 * @param timeZone
 *
 * @returns is day in range
 */
export const isDayMomentInsideRange = (dayMoment: Moment, start: Date, end: Date, timeZone: string): boolean => {
  const startOfDay = moment.tz(dayMoment.toArray().slice(0, 3), timeZone);

  // Removing 1 millisecond, solves the exclusivity issue.
  // Because we are only using the date and not the exact time we can remove the
  // 1ms from the end date.
  // Note about timeUnit with isBetween: in the event that the from and to parameters are the same,
  // but the inclusivity parameters are different, false will preside.
  // => we need to use []
  const inclusiveEndDate = moment.tz(new Date(end.getTime() - 1), timeZone);

  return startOfDay.isBetween(start, inclusiveEndDate, 'day', '[]');
};

/**
 * Convert timestamp to date
 * @param timestamp
 *
 * @returns timestamp converted to date
 */
export const timestampToDate = (timestamp: string): Date => {
  return new Date(Number.parseInt(timestamp, 10));
};

////////////////////////////////////////////////////////////////////
// Manipulate time: time-of-day between different time zones etc. //
////////////////////////////////////////////////////////////////////

/**
 * Returns a new date, which indicates the same time of day in a given time zone
 * as given date is in local time zone
 *
 * @param date
 * @param timeZone
 *
 * @returns date in given time zone
 */
export const timeOfDayFromLocalToTimeZone = (date: Date, timeZone: string): Date => {
  return moment.tz(moment(date).format('YYYY-MM-DD HH:mm:ss'), timeZone).toDate();
};

/**
 * Returns a new date, which indicates the same time of day in a local time zone
 * as given date is in specified time zone
 *
 * @param date
 * @param timeZone
 *
 * @returns date in given time zone
 */
export const timeOfDayFromTimeZoneToLocal = (date: Date, timeZone: string): Date => {
  return moment(
    moment(date)
      .tz(timeZone)
      .format('YYYY-MM-DD HH:mm:ss')
  ).toDate();
};

/**
 * Get start of time unit (e.g. start of day)
 *
 * @param date date instance to be converted
 * @param unit time-unit (e.g. "day")
 * @param timeZone time zone id
 *
 * @returns date object converted to the start of given unit
 */
export const getStartOf = (
  date: Date,
  unit: moment.unitOfTime.StartOf,
  timeZone?: string,
  offset = 0,
  offsetUnit: moment.unitOfTime.DurationConstructor = 'days'
): Date => {
  const m = timeZone
    ? moment(date)
        .clone()
        .tz(timeZone)
    : moment(date).clone();

  const startOfUnit = m.startOf(unit);
  // Note: there is an issue with the Moment library when dealing with
  //  Daylight Saving Times (DST) in the 'Atlantic/Azores' time zone.
  //  When calculating the start of the day that follows March 30th, Moment
  // returns 23:00 on the same day due to the switch in DST. The point
  // in time 00:00 does not exist in this timezone when DST takes effect.
  // This creates an infinite loop in the code as it expects to receive the
  // date following the date that was queried. A couple of other time
  // zones apply DST around midnight too. Most time zones apply DST
  // at 03:00 to avoid this issue.
  //
  // The fix (for the infinite loop) is to ask for the next day and then add extra hours
  // (10 hours) to that date. After that, we can ask the start of the day using
  // startOf 'day' (or week/month). Using this logic, calculating the
  // start of the next day in the Atlantic/Azores timezone on the 30th of March,
  // this returns 01:00 (March 31st), which is the actual start of the next day.
  // https://github.com/moment/moment-timezone/issues/409
  const startOfUnitWithOffset =
    offset === 0
      ? startOfUnit
      : ['day', 'week', 'month'].includes(unit)
      ? startOfUnit
          .add(offset, offsetUnit)
          .add(10, 'hours')
          .startOf(unit)
      : startOfUnit.add(offset, offsetUnit);
  return startOfUnitWithOffset.toDate();
};

/**
 * Adds time-units to the date
 *
 * @param date date to be manipulated
 * @param offset offset of time-units (e.g. "3" days)
 * @param unit time-unit (e.g. "days")
 * @param timeZone time zone name
 *
 * @returns date with given offset added
 */
export const addTime = (date: Date, offset: number, unit: moment.unitOfTime.DurationConstructor, timeZone?: string): Date => {
  const m = timeZone
    ? moment(date)
        .clone()
        .tz(timeZone)
    : moment(date).clone();
  return m.add(offset, unit).toDate();
};

/**
 * Subtract time-units from the date
 *
 * @param date date to be manipulated
 * @param offset offset of time-units (e.g. "3" days)
 * @param unit time-unit (e.g. "days")
 * @param timeZone time zone name
 *
 * @returns date with given offset subtracted
 */
export const subtractTime = (date: Date, offset: number, unit: moment.unitOfTime.DurationConstructor, timeZone?: string): Date => {
  const m = timeZone
    ? moment(date)
        .clone()
        .tz(timeZone)
    : moment(date).clone();
  return m.subtract(offset, unit).toDate();
};

///////////////
// Durations //
///////////////

/**
 * Calculate the number of days between the given dates.
 * This uses moment#diff and, therefore, it just checks,
 * if there are 1000x60x60x24 milliseconds between date objects.
 *
 * Note: This should not be used for checking if the local date has
 *       changed between "2021-04-07 23:00" and "2021-04-08 05:00".
 *
 * @param startDate start of the time period
 * @param endDate end of the time period. NOTE: with daily
 * bookings, it is expected that this date is the exclusive end date,
 * i.e. the last day of the booking is the previous date of this end
 * date.
 *
 * @throws Will throw if the end date is before the start date
 * @returns number of days between the given dates
 */
export const daysBetween = (startDate: Date, endDate: Date): number => {
  const days = moment(endDate).diff(startDate, 'days');
  if (days < 0) {
    throw new Error('End date cannot be before start date');
  }
  return days;
};

/**
 * Count the number of minutes between the given Date objects.
 *
 * @param startDate start of the time period
 * @param endDate end of the time period.
 *
 * @returns number of minutes between the given Date objects
 */
export const minutesBetween = (startDate: Date, endDate: Date): number => {
  const minutes = moment(endDate).diff(startDate, 'minutes');
  return minutes;
};

/**
 * Calculate the difference between the given dates
 *
 * @param startDate start of the time period
 * @param endDate end of the time period.
 * @param unit time unit. E.g. 'years'.
 * @param useFloat Should return floating point numbers?
 *
 * @returns time difference between the given Date objects using given unit
 */
export const diffInTime = (startDate: Date, endDate: Date, unit: moment.unitOfTime.Diff, useFloat = false): number => {
  return moment(startDate).diff(endDate, unit, useFloat);
};

////////////////////////////
// Parsing and formatting //
////////////////////////////

interface TimeZoneOptions {
  timeZone?: string;
}

interface IntlObject {
  formatDate: (date: Date, options?: Intl.DateTimeFormatOptions & TimeZoneOptions) => string;
  now?: Date | (() => number);
}

const getTimeZoneMaybe = (timeZone?: string): TimeZoneOptions => {
  if (timeZone) {
    if (!isTimeZoneSupported()) {
      throw new Error(`Your browser doesn't support time zones.`);
    }

    if (!isValidTimeZone(timeZone)) {
      throw new Error(`Given time zone key (${timeZone}) is not valid.`);
    }
    return { timeZone };
  }
  return {};
};

/**
 * Format the given date. Printed string depends on how close the date is the current day.
 * E.g. "Today, 9:10 PM", "Sun 6:02 PM", "Jul 20, 6:02 PM", "Jul 20 2020, 6:02 PM"
 *
 * @param date Date to be formatted
 * @param intl Intl object from react-intl
 * @param todayString translation for the current day
 * @param opts options. Can be used to pass in timeZone. It should represent IANA time zone key.
 *
 * @returns formatted date
 */
export const formatDateWithProximity = (
  date: Date,
  intl: IntlObject,
  todayString: string,
  opts: TimeZoneOptions = {}
): string => {
  const paramsValid = intl && date instanceof Date && typeof todayString === 'string';
  if (!paramsValid) {
    throw new Error(`Invalid params for formatDate: (${date}, ${intl}, ${todayString})`);
  }

  // If timeZone parameter is set, use it as formatting option
  const { timeZone } = opts;
  const timeZoneMaybe = getTimeZoneMaybe(timeZone);

  // By default we can use moment() directly but in tests we need to use a specific dates.
  // Tests inject now() function to intl wich returns predefined date
  const now = intl.now ? (typeof intl.now === 'function' ? moment(intl.now()) : moment(intl.now)) : moment();

  // isSame: if the two moments have different time zones, the time zone of the first moment will be used for the comparison.
  const localizedNow = timeZoneMaybe.timeZone ? now.tz(timeZone) : now;

  // Helper to create format options with timeZone
  const createFormatOptions = (
    baseOptions: Intl.DateTimeFormatOptions
  ): Intl.DateTimeFormatOptions & TimeZoneOptions => {
    return timeZoneMaybe.timeZone
      ? { ...baseOptions, timeZone: timeZoneMaybe.timeZone }
      : baseOptions;
  };

  if (localizedNow.isSame(date, 'day')) {
    // e.g. "Today, 9:10 PM"
    const formattedTime = intl.formatDate(
      date,
      createFormatOptions({
        hour: 'numeric',
        minute: 'numeric',
      })
    );
    return `${todayString}, ${formattedTime}`;
  } else if (localizedNow.isSame(date, 'week')) {
    // e.g.
    // en-US: "Sun 6:02 PM"
    // en-GB: "Sun 18:02"
    // fr-FR: "dim. 18:02"
    return intl.formatDate(
      date,
      createFormatOptions({
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
      })
    );
  } else if (localizedNow.isSame(date, 'year')) {
    // e.g.
    // en-US: "Jul 20, 6:02 PM"
    // en-GB: "20 Jul, 18:02"
    // fr-FR: "20 juil., 18:02"
    return intl.formatDate(
      date,
      createFormatOptions({
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
    );
  } else {
    // e.g.
    // en-US: "Jul 20, 2020, 6:02 PM"
    // en-GB: "20 Jul 2020, 18:02"
    // fr-FR: "20 juil. 2020, 18:02"
    return intl.formatDate(
      date,
      createFormatOptions({
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
    );
  }
};

interface DatePartials {
  date: string;
  time: string;
  dateAndTime: string;
}

/**
 * Formats date to into multiple different ways:
 * - date "Mar 24"
 * - time "8:07 PM"
 * - dateAndTime: "Mar 24, 8:07 PM"
 *
 * If date is on different year, it will show it.
 *
 * @param date to be formatted
 * @param intl Intl object from react-intl
 * @param opts options. Can be used to pass in timeZone. It should represent IANA time zone key.
 *
 * @returns "{ date, time, dateAndTime }"
 */
export const formatDateIntoPartials = (date: Date, intl: IntlObject, opts: TimeZoneOptions = {}): DatePartials => {
  // If timeZone parameter is set, use it as formatting option
  const { timeZone } = opts;
  const timeZoneMaybe = getTimeZoneMaybe(timeZone);

  // By default we can use moment() directly but in tests we need to use a specific dates.
  // Tests inject now() function to intl wich returns predefined date
  const now = intl.now ? (typeof intl.now === 'function' ? moment(intl.now()) : moment(intl.now)) : moment();

  // isSame: if the two moments have different time zones, the time zone of the first moment will be used for the comparison.
  const localizedNow = timeZoneMaybe.timeZone ? now.tz(timeZone) : now;
  const sameYear = localizedNow.isSame(date, 'year');

  // Helper to create format options with timeZone
  const createFormatOptions = (
    baseOptions: Intl.DateTimeFormatOptions
  ): Intl.DateTimeFormatOptions & TimeZoneOptions => {
    const options: Intl.DateTimeFormatOptions & TimeZoneOptions = { ...baseOptions };
    if (timeZoneMaybe.timeZone) {
      options.timeZone = timeZoneMaybe.timeZone;
    }
    return options;
  };

  return {
    date: intl.formatDate(
      date,
      createFormatOptions({
        month: 'short',
        day: 'numeric',
        ...(sameYear ? {} : { year: 'numeric' }),
      })
    ),
    time: intl.formatDate(
      date,
      createFormatOptions({
        hour: 'numeric',
        minute: 'numeric',
      })
    ),
    dateAndTime: intl.formatDate(
      date,
      createFormatOptions({
        ...(sameYear ? {} : { year: 'numeric' }),
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
    ),
  };
};

/**
 * Parses given date string in ISO8601 format('YYYY-MM-DD') to date in
 * the given time zone.
 *
 * This is used in search when filtering by time-based availability.
 *
 * Example:
 * ('2020-04-15', 'Etc/UTC') => new Date('2020-04-15T00:00:00.000Z')
 * ('2020-04-15', 'Europe/Helsinki') => new Date('2020-04-14T21:00:00.000Z')
 *
 * @param dateString in 'YYYY-MM-DD' format
 * @param timeZone time zone id, see:
 *   https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
 *
 * @returns date
 */
export const parseDateFromISO8601 = (dateString: string, timeZone?: string | null): Date => {
  return timeZone
    ? moment.tz(dateString, 'YYYY-MM-DD', timeZone).toDate()
    : moment(dateString, 'YYYY-MM-DD').toDate();
};

/**
 * Parses a date string that has format like "YYYY-MM-DD HH:mm" into localized date
 * @param dateTimeString
 * @param timeZone time zone id, see:
 *   https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
 * @returns returns Date object
 */
export const parseDateTimeString = (dateTimeString: string, timeZone?: string | null): Date => {
  return timeZone
    ? moment.tz(dateTimeString, 'YYYY-MM-DD HH:mm', timeZone).toDate()
    : moment(dateTimeString, 'YYYY-MM-DD HH:mm').toDate();
};

/**
 * Converts date to string ISO8601 format ('YYYY-MM-DD').
 * This string is used e.g. in urlParam.
 *
 * @param date
 * @param timeZone time zone id, see:
 *   https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
 *
 * @returns string in 'YYYY-MM-DD' format
 */
export const stringifyDateToISO8601 = (date: Date, timeZone?: string | null): string => {
  return timeZone
    ? moment(date)
        .tz(timeZone)
        .format('YYYY-MM-DD')
    : moment(date).format('YYYY-MM-DD');
};

///////////////////////
// Time unit helpers //
///////////////////////

interface BoundaryData {
  timestamp: number;
  timeOfDay: string;
}

interface FindBookingUnitBoundariesParams {
  cumulatedResults: BoundaryData[];
  currentBoundary: Date;
  startMoment: Moment;
  endMoment: Moment;
  nextBoundaryFn: (currentDate: Date, unitCount: number, timeUnit: string, timeZone: string) => Date;
  intl: IntlObject;
  timeZone: string;
  timeUnit?: string;
  unitCount?: number;
}

// NOTE: If your customization is using different time-units than hours
// and different boundaries than sharp hours, you need to modify these functions:
// - findBookingUnitBoundaries (DST changes)
// - findNextBoundary
// - getSharpHours
// - getStartHours
// - getEndHours

// Helper function for exported function: getSharpHours
// Recursively find boundaries for bookable time slots.
const findBookingUnitBoundaries = (params: FindBookingUnitBoundariesParams): BoundaryData[] => {
  const {
    cumulatedResults,
    currentBoundary,
    startMoment,
    endMoment,
    nextBoundaryFn,
    intl,
    timeZone,
    timeUnit = 'hour',
    unitCount = 1,
  } = params;

  if (moment(currentBoundary).isBetween(startMoment, endMoment, null, '[]')) {
    const timeOfDay = formatDateIntoPartials(currentBoundary, intl, { timeZone })?.time;

    // NOTE: the daylight saving time (DST) can create the same time of day two times.
    const newBoundary: BoundaryData[] = [
      {
        timestamp: currentBoundary.valueOf(),
        timeOfDay,
      },
    ];

    return findBookingUnitBoundaries({
      ...params,
      cumulatedResults: [...cumulatedResults, ...newBoundary],
      currentBoundary: nextBoundaryFn(currentBoundary, unitCount, timeUnit, timeZone),
    });
  }
  return cumulatedResults;
};

/**
 * Find the next boundary for the given time unit.
 *
 * @example
 * findNextBoundary(new Date('2025-02-06T00:22:00.000Z'), 1, 'hour', 'Europe/Helsinki').toISOString()
 * => 2025-02-06T01:00:00.000Z
 * findNextBoundary(new Date('2025-02-06T00:22:00.000Z'), 1, 'quarterHour', 'Europe/Helsinki').toISOString()
 * => 2025-02-06T00:30:00.000Z
 *
 * @param currentDate Start point for looking next sharp hour.
 * @param unitCount number of time units to add.
 * @param timeUnit scope. e.g. 'hour', 'day'
 * @param timeZone name. It should represent IANA timezone key.
 *
 * @returns an array of boundary data. e.g. [{timestamp: 1707484800000, timeOfDay: '12:00'}]
 */
// Type guard to check if a time unit config has timeUnitInMinutes
const hasTimeUnitInMinutes = (
  config: typeof bookingTimeUnits[TimeUnit]
): config is { timeUnit: string; timeUnitInMinutes: number; isCustom: boolean } => {
  return 'timeUnitInMinutes' in config && typeof config.timeUnitInMinutes === 'number';
};

export const findNextBoundary = (
  currentDate: Date,
  unitCount: number,
  timeUnit: string,
  timeZone: string
): Date => {
  const unitConfig = bookingTimeUnits[timeUnit as TimeUnit];
  const isCustom = unitConfig?.isCustom;

  if (isCustom && hasTimeUnitInMinutes(unitConfig)) {
    // If the time unit is custom, we need to use startOfMinuteBasedInterval function to adjust 00, 15, 30, 45 rounding.
    const customTimeUnitInMinutes = unitConfig.timeUnitInMinutes;
    const minuteOffset = unitCount * customTimeUnitInMinutes;

    return moment(currentDate)
      .clone()
      .tz(timeZone)
      .add(minuteOffset, 'minute')
      .startOfMinuteBasedInterval(customTimeUnitInMinutes)
      .toDate();
  } else {
    // Other time units are handled with the default moment.js functions
    return moment(currentDate)
      .clone()
      .tz(timeZone)
      .add(unitCount, timeUnit as moment.unitOfTime.DurationConstructor)
      .startOf(timeUnit as moment.unitOfTime.StartOf)
      .toDate();
  }
};

/**
 * Find the boundaries using the given time unit.
 *
 * @param startTime - find boundaries from this time
 * @param endTime - find boundaries until this time
 * @param unitCount - The number of time units to add between boundaries.
 * @param timeUnit - The time unit. (E.g. 'hour')
 * @param timeZone - The time zone key. (E.g. 'Europe/Helsinki')
 * @param intl - The intl object.
 * @returns The boundaries of the time unit.
 */
export const getBoundaries = (
  startTime: Date,
  endTime: Date,
  unitCount: number,
  timeUnit: string,
  timeZone: string,
  intl: IntlObject
): BoundaryData[] => {
  if (!moment.tz.zone(timeZone)) {
    throw new Error(
      'Time zones are not loaded into moment-timezone. "getBoundaries" function uses time zones.'
    );
  }

  // Select a moment before startTime to find next possible sharp hour.
  // I.e. startTime might be a sharp hour.
  const millisecondBeforeStartTime = new Date(startTime.getTime() - 1);
  return findBookingUnitBoundaries({
    currentBoundary: findNextBoundary(millisecondBeforeStartTime, 1, timeUnit, timeZone),
    startMoment: moment(startTime),
    endMoment: moment(endTime),
    nextBoundaryFn: findNextBoundary,
    cumulatedResults: [],
    intl,
    timeZone,
    timeUnit,
    unitCount,
  });
};

/**
 * Find sharp hours inside given time window. Returned strings are localized to given time zone.
 *
 * > getSharpHours(new Date('2019-09-18T08:00:00.000Z'), new Date('2019-09-18T11:00:00.000Z'), 'Europe/Helsinki', intl);
 * => [
 *    {
 *      "timestamp": 1568793600000,
 *      "timeOfDay": "11:00",
 *    },
 *    {
 *      "timestamp": 1568797200000,
 *      "timeOfDay": "12:00",
 *    },
 *    {
 *      "timestamp": 1568800800000,
 *      "timeOfDay": "13:00",
 *    },
 *    {
 *      "timestamp": 1568804400000,
 *      "timeOfDay": "14:00",
 *    },
 *  ]
 *
 * @param startTime Start point of available time window.
 * @param endTime End point of available time window.
 * @param timeZone timezone name. It should represent IANA timezone key.
 * @param intl containing formatting options for Intl.DateTimeFormat.
 *
 * @returns an array of objects with keys timestamp and timeOfDay.
 */
export const getSharpHours = (startTime: Date, endTime: Date, timeZone: string, intl: IntlObject): BoundaryData[] => {
  return getBoundaries(startTime, endTime, 1, 'hour', timeZone, intl);
};

/**
 * Find sharp start hours for bookable time units (hour) inside given time window.
 * Returned strings are localized to given time zone.
 *
 * > getStartHours(new Date('2019-09-18T08:00:00.000Z'), new Date('2019-09-18T11:00:00.000Z'), 'Europe/Helsinki', intl);
 * => [
 *    {
 *      "timestamp": 1568793600000,
 *      "timeOfDay": "11:00",
 *    },
 *    {
 *      "timestamp": 1568797200000,
 *      "timeOfDay": "12:00",
 *    },
 *    {
 *      "timestamp": 1568800800000,
 *      "timeOfDay": "13:00",
 *    },
 *  ]
 *
 * @param startTime Start point of available time window.
 * @param endTime End point of available time window.
 * @param timeZone timezone name. It should represent IANA timezone key.
 * @param intl containing formatting options for Intl.DateTimeFormat.
 *
 * @returns an array of objects with keys timestamp and timeOfDay.
 */
export const getStartHours = (startTime: Date, endTime: Date, timeZone: string, intl: IntlObject): BoundaryData[] => {
  const hours = getSharpHours(startTime, endTime, timeZone, intl);
  return hours.length < 2 ? hours : hours.slice(0, -1);
};

/**
 * Find sharp end hours for bookable time units (hour) inside given time window.
 * Returned strings are localized to given time zone.
 *
 * > getStartingHours(new Date('2019-09-18T08:00:00.000Z'), new Date('2019-09-18T11:00:00.000Z'), 'Europe/Helsinki', intl);
 * => [
 *    {
 *      "timestamp": 1568797200000,
 *      "timeOfDay": "12:00",
 *    },
 *    {
 *      "timestamp": 1568800800000,
 *      "timeOfDay": "13:00",
 *    },
 *    {
 *      "timestamp": 1568804400000,
 *      "timeOfDay": "14:00",
 *    },
 *  ]
 *
 * @param startTime Start point of available time window.
 * @param endTime End point of available time window.
 * @param timeZone timezone name. It should represent IANA timezone key.
 * @param intl containing formatting options for Intl.DateTimeFormat.
 *
 * @returns an array of objects with keys timestamp and timeOfDay.
 */
export const getEndHours = (startTime: Date, endTime: Date, timeZone: string, intl: IntlObject): BoundaryData[] => {
  const hours = getSharpHours(startTime, endTime, timeZone, intl);
  return hours.length < 2 ? [] : hours.slice(1);
};

//////////
// Misc //
//////////

/**
 * Format the given date to month id/string: 'YYYY-MM'.
 *
 * @param date to be formatted
 * @param timeZone time zone name (optional parameter).
 *
 * @returns formatted month string
 */
export const monthIdString = (date: Date, timeZone?: string | null): string => {
  return timeZone
    ? moment(date)
        .tz(timeZone)
        .format('YYYY-MM')
    : moment(date).format('YYYY-MM');
};

/**
 * Formats string ('YYYY-MM-DD') in given time zone to format ('0000-00-00T00:00:00.000Z') and adds one day.
 * This is used as end date of the search query.
 * One day must be added because end of the availability is exclusive in API.
 *
 * @param dateString string in 'YYYY-MM-DD'format
 * @param timeZone time zone name.
 *
 * @returns string in '0000-00-00T00:00:00.000Z' format
 */
export const getExclusiveEndDate = (dateString: string, timeZone: string): Date => {
  return moment
    .tz(dateString, timeZone)
    .add(1, 'days')
    .startOf('day')
    .toDate();
};

/**
 * Get the day (number) of the week (similar to "new Date().getDay()")
 * @param date
 * @param timeZone name. It should represent IANA timezone key.
 * @returns the day of week number 0(Sun) ... 6(Sat)
 */
export const getDayOfWeek = (date: Date, timeZone: string): number => {
  return timeZone
    ? moment(date)
        .tz(timeZone)
        .day()
    : moment(date).day();
};

/**
 * Get the start of a week as a Momemnt instance.
 * This is used by getStartOfWeek function (e.g. WeeklyCalendar)
 * @param dayMoment moment instance representing a day
 * @param timeZone name. It should represent IANA timezone key.
 * @param firstDayOfWeek (which weekday is the first day?)
 * @returns return moment object representing the first moment of the week where dayMoment belongs to
 */
const getStartOfWeekAsMoment = (dayMoment: Moment, timeZone: string, firstDayOfWeek: number): Moment => {
  const m = timeZone ? dayMoment.clone().tz(timeZone) : dayMoment.clone();
  let d = m.startOf('day');
  const diffToSunday = d.day();
  const adjustOffset =
    diffToSunday === 0 && firstDayOfWeek > 0 ? -7 + firstDayOfWeek : firstDayOfWeek;
  const startOfWeek = d.date() - diffToSunday + adjustOffset; // adjust when day is sunday
  return d.clone().date(startOfWeek);
};

/**
 * Get the end of a week as a Momemnt instance.
 * This is used by getEndOfWeek function (e.g. WeeklyCalendar)
 *
 * @param dayMoment moment instance representing a day
 * @param timeZone name. It should represent IANA timezone key.
 * @param firstDayOfWeek (which weekday is the first day?)
 * @returns return moment object representing the end day of the week where dayMoment belongs to
 */
const getEndOfWeekAsMoment = (dayMoment: Moment, timeZone: string, firstDayOfWeek: number): Moment => {
  const startOfWeek = getStartOfWeekAsMoment(dayMoment, timeZone, firstDayOfWeek);
  const endOfWeek = startOfWeek.add(6, 'days').startOf('day');
  return endOfWeek;
};

/**
 * Get the start of a week as a Date instance.
 * This is used by WeeklyCalendar
 * @param date instance
 * @param timeZone name. It should represent IANA timezone key.
 * @param firstDayOfWeek (which weekday is the first day?)
 * @returns a Date object representing the first day of the week where given date belongs to
 */
export const getStartOfWeek = (date: Date, timeZone: string, firstDayOfWeek: number): Date => {
  const m = timeZone ? moment(date).tz(timeZone) : moment(date);
  return getStartOfWeekAsMoment(m, timeZone, firstDayOfWeek).toDate();
};

/**
 * Get the end of a week as a Date instance.
 * This is used by WeeklyCalendar
 * @param date instance
 * @param timeZone name. It should represent IANA timezone key.
 * @param firstDayOfWeek (which weekday is the first day?)
 * @returns a Date object representing the last day of the week where given date belongs to
 */
export const getEndOfWeek = (date: Date, timeZone: string, firstDayOfWeek: number): Date => {
  const m = timeZone ? moment(date).tz(timeZone) : moment(date);
  return getEndOfWeekAsMoment(m, timeZone, firstDayOfWeek).toDate();
};
