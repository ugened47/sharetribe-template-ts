import React from 'react';
import { Field } from 'react-final-form';
import { FieldArray } from 'react-final-form-arrays';
import classNames from 'classnames';
import { FormattedMessage } from '../../../../../util/reactIntl';
import {
  InlineTextButton,
  FieldSelect,
  FieldCheckbox,
  IconDelete,
} from '../../../../../components';
import FieldSeatsInput from '../FieldSeatsInput/FieldSeatsInput';
import css from './AvailabilityPlanEntries.module.css';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface Time {
  hour: string;
  formatted: string;
}

interface AvailabilityPlanEntry {
  dayOfWeek: string;
  startTime: string | null;
  endTime: string | null;
  seats: number;
}

interface TimeRangeSelectsProps {
  name: string;
  index: number;
  availableStartHours: string[];
  availableEndHours: string[];
  isTimeSetFn: (time: 'startTime' | 'endTime') => boolean;
  isNextDay: boolean;
  entries: AvailabilityPlanEntry[];
  onRemove: () => void;
  unitType: 'hour' | 'day' | 'night';
  useMultipleSeats: boolean;
  intl: any;
}

interface FieldHiddenProps {
  name: string;
}

interface TimeRangeHiddenProps {
  name: string;
}

interface SeatsWithTimeRangeHiddenProps {
  name: string;
  unitType: 'hour' | 'day' | 'night';
  intl: any;
}

interface AvailabilityPlanEntriesProps {
  dayOfWeek: string;
  useFullDays: boolean;
  useMultipleSeats: boolean;
  unitType: 'hour' | 'day' | 'night';
  values: any;
  formApi: any;
  intl: any;
}

interface FormatDate {
  formatTime: (date: Date, options: any) => string;
}

const printHourStrings = (h: number): string => (h > 9 ? `${h}:00` : `0${h}:00`);

const ALL_START_HOURS = HOURS.map((_, i) => printHourStrings(i));
const ALL_END_HOURS = HOURS.map((_, i) => printHourStrings(i + 1));

const localizedHourStrings = (hour24: string, intl: FormatDate): string => {
  const hour = Number.parseInt(hour24.split(':')[0]);
  const date = new Date(`${new Date().getUTCFullYear()}-01-01T00:00:00.000Z`);
  date.setUTCHours(hour);
  return intl.formatTime(date, {
    hour: 'numeric',
    minute: 'numeric',
    timeZone: 'Etc/UTC',
  });
};

const sortEntries = (defaultCompareReturn = 0) => (a: AvailabilityPlanEntry, b: AvailabilityPlanEntry) => {
  if (a.startTime && b.startTime) {
    const aStart = Number.parseInt(a.startTime.split(':')[0]);
    const bStart = Number.parseInt(b.startTime.split(':')[0]);
    return aStart - bStart;
  }
  return defaultCompareReturn;
};

const findEntryFn = (entry: AvailabilityPlanEntry) => (e: AvailabilityPlanEntry) =>
  e.startTime === entry.startTime && e.endTime === entry.endTime;

const filterStartHours = (
  availableStartHours: string[],
  entries: AvailabilityPlanEntry[],
  index: number
): string[] => {
  const currentEntry = entries[index];

  if (!currentEntry.endTime) {
    return availableStartHours;
  }

  const sortedEntries = [...entries].sort(sortEntries());
  const currentIndex = sortedEntries.findIndex(findEntryFn(currentEntry));
  const prevEntry = sortedEntries[currentIndex - 1];
  const pickBefore = (time: string) => (h: string) => h < time;
  const pickBetween = (start: string, end: string) => (h: string) => h >= start && h < end;

  return !prevEntry || !prevEntry.endTime
    ? availableStartHours.filter(pickBefore(currentEntry.endTime))
    : availableStartHours.filter(pickBetween(prevEntry.endTime, currentEntry.endTime));
};

const filterEndHours = (
  availableEndHours: string[],
  entries: AvailabilityPlanEntry[],
  index: number
): string[] => {
  const currentEntry = entries[index];

  if (!currentEntry.startTime) {
    return [];
  }

  const sortedEntries = [...entries].sort(sortEntries(-1));
  const currentIndex = sortedEntries.findIndex(findEntryFn(currentEntry));
  const nextEntry = sortedEntries[currentIndex + 1];
  const pickAfter = (time: string) => (h: string) => h > time;
  const pickBetween = (start: string, end: string) => (h: string) => h > start && h <= end;

  return !nextEntry || !nextEntry.startTime
    ? availableEndHours.filter(pickAfter(currentEntry.startTime))
    : availableEndHours.filter(pickBetween(currentEntry.startTime, nextEntry.startTime));
};

const getEntryBoundaries = (entries: AvailabilityPlanEntry[], findStartHours: boolean) => (index: number): string[] => {
  const boundaryDiff = findStartHours ? 0 : 1;

  return entries.reduce((allHours: string[], entry, i) => {
    const { startTime, endTime } = entry || {};

    if (i !== index && startTime && endTime) {
      const startHour = Number.parseInt(startTime.split(':')[0]);
      const endHour = Number.parseInt(endTime.split(':')[0]);
      const hoursBetween = Array.from({ length: endHour - startHour }, (_, i) =>
        printHourStrings(startHour + i + boundaryDiff)
      );

      return allHours.concat(hoursBetween);
    }

    return allHours;
  }, []);
};

const TimeRangeSelects: React.FC<TimeRangeSelectsProps> = (props) => {
  const {
    name,
    index,
    availableStartHours,
    availableEndHours,
    isTimeSetFn,
    isNextDay,
    entries,
    onRemove,
    unitType,
    useMultipleSeats,
    intl,
  } = props;

  return (
    <div className={css.segmentWrapper} key={name}>
      <div className={css.segment}>
        <label>
          <FormattedMessage id="EditListingAvailabilityPlanForm.selectTime" />
        </label>
        <div className={css.timeRangeRow}>
          <FieldSelect
            id={`${name}.startTime`}
            name={`${name}.startTime`}
            rootClassName={css.hourField}
            selectClassName={classNames(css.fieldSelect, {
              [css.notSelected]: !isTimeSetFn('startTime'),
            })}
          >
            <option disabled value="">
              {intl.formatMessage({
                id: 'EditListingAvailabilityPlanForm.startTimePlaceholder',
              })}
            </option>
            {filterStartHours(availableStartHours, entries, index).map(s => (
              <option value={s} key={s}>
                {localizedHourStrings(s, intl)}
              </option>
            ))}
          </FieldSelect>
          <span className={css.dashBetweenTimes}>
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="16" fill="none">
              <path d="M3.5 8h10" strokeWidth="1.333" strokeLinecap="round" />
            </svg>
          </span>
          <FieldSelect
            id={`${name}.endTime`}
            name={`${name}.endTime`}
            rootClassName={css.hourField}
            selectClassName={classNames(css.fieldSelect, {
              [css.notSelected]: !isTimeSetFn('endTime'),
            })}
          >
            <option disabled value="">
              {intl.formatMessage({
                id: 'EditListingAvailabilityPlanForm.endTimePlaceholder',
              })}
            </option>
            {filterEndHours(availableEndHours, entries, index).map(s => (
              <option value={s} key={s}>
                {localizedHourStrings(s, intl)}
              </option>
            ))}
          </FieldSelect>
          <div className={classNames(css.plus1Day, { [css.showPlus1Day]: isNextDay })}>
            <FormattedMessage id="EditListingAvailabilityPlanForm.plus1Day" />
          </div>
        </div>
      </div>
      {useMultipleSeats ? (
        <div className={css.segment}>
          <FieldSeatsInput
            id={`${name}.seats`}
            name={`${name}.seats`}
            inputRootClass={css.seatsInput}
            rootClassName={css.seatsField}
            unitType={unitType}
            intl={intl}
          />
        </div>
      ) : (
        <FieldHidden name={`${name}.seats`} />
      )}
      <div
        className={css.fieldArrayDelete}
        onClick={onRemove}
        style={{ cursor: 'pointer' }}
      >
        <IconDelete rootClassName={css.deleteIcon} />
        <FormattedMessage id="EditListingAvailabilityPlanForm.delete" />
      </div>
    </div>
  );
};

const FieldHidden: React.FC<FieldHiddenProps> = (props) => {
  const { name } = props;
  return (
    <Field id={name} name={name} type="hidden">
      {fieldRenderProps => <input {...(fieldRenderProps?.input as any)} />}
    </Field>
  );
};

const TimeRangeHidden: React.FC<TimeRangeHiddenProps> = (props) => {
  const { name } = props;
  return (
    <div className={css.timeRangeHidden}>
      <FieldHidden name={`${name}.startTime`} />
      <FieldHidden name={`${name}.endTime`} />
    </div>
  );
};

const SeatsWithTimeRangeHidden: React.FC<SeatsWithTimeRangeHiddenProps> = (props) => {
  const { name, unitType, intl } = props;
  return (
    <>
      <TimeRangeHidden name={name} />
      <FieldSeatsInput
        id={`${name}.seats`}
        name={`${name}.seats`}
        inputRootClass={css.seatsInput}
        rootClassName={css.seatsField}
        unitType={unitType}
        intl={intl}
      />
    </>
  );
};

const AvailabilityPlanEntries: React.FC<AvailabilityPlanEntriesProps> = (props) => {
  const { dayOfWeek, useFullDays, useMultipleSeats, unitType, values, formApi, intl } = props;
  const entries = values[dayOfWeek];
  const hasEntries = entries && entries[0];
  const getEntryStartTimes = getEntryBoundaries(entries as AvailabilityPlanEntry[], true);
  const getEntryEndTimes = getEntryBoundaries(entries as AvailabilityPlanEntry[], false);

  const checkboxName = `checkbox_${dayOfWeek}`;
  return (
    <div className={classNames(css.weekDay, hasEntries ? css.hasEntries : null)}>
      <div className={css.dayOfWeek}>
        <FieldCheckbox
          key={checkboxName}
          id={checkboxName}
          className={css.dayOfWeekContent}
          name="activePlanDays"
          useSuccessColor
          label={intl.formatMessage({
            id: `EditListingAvailabilityPlanForm.dayOfWeek.${dayOfWeek}`,
          })}
          value={dayOfWeek}
          onChange={e => {
            const isChecked = e.target.checked;

            if (useFullDays) {
              if (isChecked) {
                const seats = useMultipleSeats ? { seats: 1 } : { seats: 1 };
                formApi.mutators.push(dayOfWeek, {
                  startTime: '00:00',
                  endTime: '24:00',
                  ...seats,
                });
              } else {
                formApi.mutators.remove(dayOfWeek, 0);
              }
            } else {
              const shouldAddEntry = isChecked && !hasEntries;
              if (shouldAddEntry) {
                const seats = useMultipleSeats ? { seats: 1 } : { seats: 1 };
                formApi.mutators.push(dayOfWeek, { startTime: null, endTime: null, ...seats });
              } else if (!isChecked) {
                formApi.mutators.removeBatch(dayOfWeek, entries);
              }
            }
          }}
        />
      </div>

      <FieldArray name={dayOfWeek}>
        {({ fields }) => {
          return (
            <div className={classNames(css.planEntriesForDay, css.planEntryFields)}>
              {fields.map((name, index) => {
                const pickUnreservedStartHours = (h: string) => !getEntryStartTimes(index).includes(h);
                const availableStartHours = ALL_START_HOURS.filter(pickUnreservedStartHours);
                const pickUnreservedEndHours = (h: string) => !getEntryEndTimes(index).includes(h);
                const availableEndHours = ALL_END_HOURS.filter(pickUnreservedEndHours);
                const isTimeSetFn = (time: 'startTime' | 'endTime') => fields.value?.[index]?.[time];
                const isNextDay = entries[index]?.endTime === '24:00';

                return useFullDays && useMultipleSeats ? (
                  <SeatsWithTimeRangeHidden
                    name={name}
                    key={name}
                    unitType={unitType}
                    intl={intl}
                  />
                ) : useFullDays ? (
                  <TimeRangeHidden name={name} key={name} />
                ) : (
                  <TimeRangeSelects
                    key={name}
                    name={name}
                    index={index}
                    useMultipleSeats={useMultipleSeats}
                    availableStartHours={availableStartHours}
                    availableEndHours={availableEndHours}
                    isTimeSetFn={isTimeSetFn}
                    entries={entries as AvailabilityPlanEntry[]}
                    isNextDay={isNextDay}
                    onRemove={() => {
                      fields.remove(index);
                      const hasOnlyOneEntry = fields.value?.length === 1;
                      if (hasOnlyOneEntry) {
                        const activeDays = values['activePlanDays'];
                        const cleanedDays = activeDays.filter((d: string) => d !== dayOfWeek);
                        formApi.change('activePlanDays', cleanedDays);
                      }
                    }}
                    unitType={unitType}
                    intl={intl}
                  />
                );
              })}

              {!useFullDays && (fields?.length || 0) > 0 ? (
                <InlineTextButton
                  type="button"
                  className={css.buttonAddNew}
                  onClick={() => fields.push({ startTime: null, endTime: null })}
                >
                  <FormattedMessage id="EditListingAvailabilityPlanForm.addAnother" />
                </InlineTextButton>
              ) : null}
            </div>
          );
        }}
      </FieldArray>
    </div>
  );
};

export default AvailabilityPlanEntries;