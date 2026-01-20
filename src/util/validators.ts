import toPairs from 'lodash/toPairs';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
import { diffInTime } from './dates';
import { extractYouTubeID } from './string';

const { LatLng, Money } = sdkTypes;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 256;

const isNonEmptyString = (val: unknown): val is string => {
  return typeof val === 'string' && val.trim().length > 0;
};

/**
 * Validator functions and helpers for Final Forms
 */

// Final Form expects and undefined value for a successful validation
const VALID = undefined;

// Type for validator functions
export type Validator<T = unknown> = (value: T) => string | undefined;

type ValidatorFactory<T = unknown> = (message: string) => Validator<T>;

export const required: ValidatorFactory = (message) => (value) => {
  if (typeof value === 'undefined' || value === null) {
    // undefined or null values are invalid
    return message as string;
  }
  if (typeof value === 'string') {
    // string must be nonempty when trimmed
    return isNonEmptyString(value) ? VALID : (message as string);
  }
  return VALID;
};

export const requiredStringNoTrim: ValidatorFactory<string> = (message) => (value) => {
  return typeof value === 'string' && value.length > 0 ? VALID : (message as string);
};

// DEPRECATED in favor of required
export const requiredBoolean: ValidatorFactory<boolean> = (message) => (value) => {
  return typeof value === 'boolean' ? VALID : (message as string);
};

// DEPRECATED in favor of required
export const requiredAndNonEmptyString: ValidatorFactory<string> = (message) => (value) => {
  return isNonEmptyString(value) ? VALID : (message as string);
};

/**
 * Validates that a string is unique in an array of strings.
 * @param currentIndex - The index of the current string in the array
 * @param stringArray - Array of strings to check against
 * @param getMessage - Function that returns an error message
 * @param toSlug - Function that converts a string to a slug
 * @returns Validator function
 */
export const uniqueString = (
  currentIndex: number,
  stringArray: string[],
  getMessage: (value: string, slug: string) => string,
  toSlug: (str: string) => string
): Validator<string> => {
  return (value: string): string | undefined => {
    if (typeof value === 'undefined' || value === null) {
      // undefined or null values are invalid
      return getMessage('', '');
    }
    const slug = toSlug(value);
    const otherSlugs = stringArray.map(toSlug).filter((_, i) => i !== currentIndex);
    const isUnique = !otherSlugs.includes(slug);
    return isUnique ? VALID : getMessage(value, slug);
  };
};

export const requiredFieldArrayCheckbox: ValidatorFactory<Record<string, boolean>> = (message) => (value) => {
  if (!value) {
    return message as string;
  }

  const entries = toPairs(value);
  const hasSelectedValues = entries.filter(e => !!e[1]).length > 0;
  return hasSelectedValues ? VALID : (message as string);
};

export const requiredSelectTreeOption: ValidatorFactory<Record<string, unknown>> = (message) => (value) => {
  if (typeof value === 'undefined' || value === null || Object.values(value)?.length === 0) {
    return message as string;
  }
  return VALID;
};

export const minLength = (message: string, minimumLength: number): Validator<{ length?: number }> => (value) => {
  const valueLength = value?.length;
  const hasLength = typeof valueLength === 'number' && valueLength !== undefined;
  return hasLength && valueLength >= minimumLength ? VALID : (message as string);
};

export const maxLength = (message: string, maximumLength: number): Validator<{ length?: number }> => (value) => {
  if (!value) {
    return VALID;
  }
  const valueLength = value?.length;
  const hasLength = typeof valueLength === 'number' && valueLength !== undefined;
  return hasLength && valueLength <= maximumLength ? VALID : (message as string);
};

export const nonEmptyArray: ValidatorFactory<unknown[]> = (message) => (value) => {
  return value && Array.isArray(value) && value.length > 0 ? VALID : (message as string);
};

export const autocompleteSearchRequired: ValidatorFactory<{ search?: unknown }> = (message) => (value) => {
  return value && value.search ? VALID : (message as string);
};

interface SelectedPlace {
  selectedPlace?: {
    address?: string;
    origin?: unknown;
  };
}

export const autocompletePlaceSelected: ValidatorFactory<SelectedPlace> = (message) => (value) => {
  const selectedPlaceIsValid =
    value &&
    value.selectedPlace &&
    value.selectedPlace.address &&
    value.selectedPlace.origin instanceof LatLng;
  return selectedPlaceIsValid ? VALID : (message as string);
};

export const bookingDateRequired: ValidatorFactory<{ date?: Date }> = (inValidDateMessage) => (value) => {
  const dateIsValid = value && value.date instanceof Date;
  return !dateIsValid ? (inValidDateMessage as string) : VALID;
};

interface BookingDates {
  startDate?: Date;
  endDate?: Date;
}

export const bookingDatesRequired = (
  inValidStartDateMessage: string,
  inValidEndDateMessage: string
): Validator<BookingDates> => (value) => {
  const startDateIsValid = value && value.startDate instanceof Date;
  const endDateIsValid = value && value.endDate instanceof Date;

  if (!startDateIsValid) {
    return inValidStartDateMessage;
  } else if (!endDateIsValid) {
    return inValidEndDateMessage;
  } else {
    return VALID;
  }
};

// Source: http://www.regular-expressions.info/email.html
// See the link above for an explanation of the tradeoffs.
const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

export const emailFormatValid: ValidatorFactory<string> = (message) => (value) => {
  return value && EMAIL_RE.test(value) ? VALID : (message as string);
};

export const moneySubUnitAmountAtLeast = (message: string, minValue: number): Validator<unknown> => (value) => {
  return (value as any) instanceof Money && (value as { amount: number }).amount >= minValue ? VALID : (message as string);
};

const parseNum = (str: string): number | null => {
  const num = Number.parseInt(str, 10);
  return Number.isNaN(num) ? null : num;
};

export const numberAtLeast = (message: string, minNumber: number): Validator<string> => (value) => {
  const valueNum = parseNum(value as string);
  return typeof valueNum === 'number' && valueNum >= minNumber ? VALID : (message as string);
};

export const validateInteger = (
  value: string,
  max: number,
  min: number,
  numberTooSmallMessage: string,
  numberTooBigMessage: string
): string | undefined => {
  const parsedValue = Number.parseInt(value, 10);
  if (parsedValue > max) {
    return numberTooBigMessage;
  }
  if (parsedValue < min) {
    return numberTooSmallMessage;
  }
  return VALID;
};

// If URL is passed to this function as null, will return VALID
export const validateYoutubeURL = (url: string | null, message: string): string | undefined => {
  return url ? (extractYouTubeID(url) ? VALID : message) : VALID;
};

interface DateValue {
  year?: string;
  month?: string;
  day?: string;
}

export const ageAtLeast = (message: string, minYears: number): Validator<DateValue> => (value) => {
  const dateValue = (value as any) as DateValue;
  const { year, month, day } = dateValue || { year: undefined, month: undefined, day: undefined };
  const dayNum = parseNum(day as string);
  const monthNum = parseNum(month as string);
  const yearNum = parseNum(year as string);

  // day, month, and year needs to be numbers
  if (dayNum !== null && monthNum !== null && yearNum !== null) {
    const now = new Date();
    const age = new Date(yearNum, monthNum - 1, dayNum);
    const ageInYears = diffInTime(now, age, 'years', true);

    return age && age instanceof Date && ageInYears >= minYears ? VALID : (message as string);
  }
  return message as string;
};

export const validBusinessURL = (message: string) => (value: any) => {
  if (typeof value === 'undefined' || value === null) {
    return message;
  }

  const disallowedChars = /[^-A-Za-z0-9+&@#/%?=~_|!:,.;()]/;
  const protocolTokens = (value as string).split(':');
  const includesProtocol = protocolTokens.length > 1;
  const usesHttpProtocol = includesProtocol && !!protocolTokens[0].match(/^(https?)/);

  const invalidCharacters = !!(value as string).match(disallowedChars);
  const invalidProtocol = !(usesHttpProtocol || !includesProtocol);
  // Stripe checks against example.com
  const isExampleDotCom = !!(value as string).match(/^(https?:\/\/example\.com|example\.com)/);
  const isLocalhost = !!(value as string).match(/^(https?:\/\/localhost($|:|\/)|localhost($|:|\/))/);
  return invalidCharacters || invalidProtocol || isExampleDotCom || isLocalhost
    ? message
    : VALID;
};

export const validSsnLast4 = (message: string) => (value: any) => {
  return (value as string).length === 4 ? VALID : message;
};

export const validHKID = (message: string) => (value: any) => {
  let val = value as string;
  // Accept value 000000000 for testing Stripe
  if (val.length === 9 && val.match(/([0]{9})/)) {
    return VALID;
  }

  // HKID format example: AB364912(5)
  // ID can start with one or two letters and the check digit in the end can be in brackets or not
  if (val.length < 8) {
    return message as string;
  }

  // Handle possible brackets in value
  if (val.charAt(val.length - 3) === '(' && val.charAt(val.length - 1) === ')') {
    val = val.substring(0, val.length - 3) + val.charAt(val.length - 2);
  }
  val = val.toUpperCase();

  // Check that pattern is correct and split value to array
  const hkidPattern = /^([A-Z]{1,2})([0-9]{6})([A0-9])$/;
  const matchArray = val.match(hkidPattern);

  if (!matchArray) {
    return message as string;
  }

  const charPart = matchArray[1];
  const numPart = matchArray[2];
  const checkDigit = matchArray[3];

  // Calculate the checksum for character part.
  // Transfer letters to numbers so that A=10, B=11, C=12 etc.
  // If there is only one letter in the ID use 36 as the first value
  // Total calculation is weighted so that 1st digit is x9, 2nd digit x8, 3rd digit x7 etc.

  const strValidChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let checkSum = 0;

  if (charPart.length === 2) {
    checkSum += 9 * (10 + strValidChars.indexOf(charPart.charAt(0)));
    checkSum += 8 * (10 + strValidChars.indexOf(charPart.charAt(1)));
  } else {
    checkSum += 9 * 36;
    checkSum += 8 * (10 + strValidChars.indexOf(charPart));
  }

  // Calculate the checksum for numeric part

  for (let i = 0, j = 7; i < numPart.length; i++, j--) {
    checkSum += j * parseInt(numPart.charAt(i), 10);
  }

  // Verify the check digit
  const remaining = checkSum % 11;
  let verify = remaining === 0 ? 0 : 11 - remaining;
  const verifyString = verify.toString();
  const isValid = verifyString === checkDigit || (verifyString === '10' && checkDigit === 'A');

  return isValid ? VALID : (message as string);
};

export const validSGID = (message: string) => (value: any) => {
  return (value as string).length === 9 ? VALID : (message as string);
};

export const composeValidators = (...validators: Array<Validator<any>>) => (value?: unknown) =>
  validators.reduce((error: string | undefined, validator) => error || validator(value as any), VALID);
