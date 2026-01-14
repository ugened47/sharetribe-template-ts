import React from 'react';

import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { FIXED } from '../../../../transactions/transaction';

// Import shared components
import { FieldRadioButton } from '../../../../components';

// Import modules from this directory
import css from './StartTimeInterval.module.css';

type StartTimeIntervalValue = 'hour' | 'halfHour' | 'quarterHour';

interface GetInitialValuesParams {
  listing: any;
}

interface FormValues {
  startTimeInterval?: StartTimeIntervalValue;
}

interface PublicData {
  startTimeInterval?: StartTimeIntervalValue;
  unitType?: string;
  [key: string]: any;
}

interface HandleSubmitValuesParams {
  values: FormValues;
  publicData: PublicData;
}

interface SubmitValuesResult {
  publicData: PublicData;
}

export const getInitialValuesForStartTimeInterval = (params: GetInitialValuesParams): FormValues => {
  const { listing } = params;
  const { publicData } = listing?.attributes || {};
  const { startTimeInterval, unitType } = publicData || {};
  const isFixedUnitType = unitType === FIXED;

  return isFixedUnitType ? { startTimeInterval: startTimeInterval || 'hour' } : {};
};

export const handleSubmitValuesForStartTimeInterval = (
  values: FormValues,
  publicData: PublicData
): SubmitValuesResult => {
  const { startTimeInterval } = values;
  const startTimeIntervalMaybe = startTimeInterval ? { startTimeInterval } : {};
  return { publicData: { ...publicData, ...startTimeIntervalMaybe } };
};

/**
 * The StartTimeInterval component.
 *
 * @component
 * @param props - Component props
 * @param props.name - The name of the input
 * @param props.idPrefix - The id prefix for the input field
 * @param formValues - The values object from React Final Form
 * @param formValues.startTimeInterval - The start time interval
 * @param props.pristine - Whether the form is pristine
 * @returns JSX Element
 */
interface StartTimeIntervalProps {
  name: string;
  idPrefix: string;
  formValues?: FormValues;
  pristine: boolean;
}

const StartTimeInterval: React.FC<StartTimeIntervalProps> = props => {
  const intl = useIntl();
  const { name, idPrefix, formValues, pristine } = props;
  const showAsPristine = formValues?.startTimeInterval == null && pristine;

  // TODO check that required works

  return (
    <fieldset className={css.root}>
      <legend className={css.label}>
        <FormattedMessage id="StartTimeInterval.label" />
      </legend>

      <FieldRadioButton
        id={`${idPrefix}_startTimeInterval_hour`}
        name={name}
        className={css.option}
        label={intl.formatMessage({ id: 'StartTimeInterval.startEveryHour' })}
        value="hour"
        showAsRequired={showAsPristine}
      />

      <FieldRadioButton
        id={`${idPrefix}_startTimeInterval_halfHour`}
        name={name}
        className={css.option}
        label={intl.formatMessage({ id: 'StartTimeInterval.startEveryHalfHour' })}
        value="halfHour"
        showAsRequired={showAsPristine}
      />

      <FieldRadioButton
        id={`${idPrefix}_startTimeInterval_quarterHour`}
        name={name}
        className={css.option}
        label={intl.formatMessage({ id: 'StartTimeInterval.startEveryQuarterHour' })}
        value="quarterHour"
        showAsRequired={showAsPristine}
      />
    </fieldset>
  );
};

export default StartTimeInterval;
