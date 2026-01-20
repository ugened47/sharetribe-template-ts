import React from 'react';
import classNames from 'classnames';
import { FieldRadioButton } from '../../../../../components';
import css from './AvailabilitySingleSeatSelector.module.css';

interface AvailabilitySingleSeatSelectorProps {
  className?: string;
  rootClassName?: string;
  idPrefix?: string;
  pristine?: boolean;
  intl: any;
}

const AvailabilitySingleSeatSelector: React.FC<AvailabilitySingleSeatSelectorProps> = props => {
  const { rootClassName, className, idPrefix, pristine, intl } = props;
  const classes = classNames(rootClassName || css.root, className);

  return (
    <div className={classes}>
      <FieldRadioButton
        id={`${idPrefix}.available`}
        name="availability"
        label={intl.formatMessage({ id: 'EditListingAvailabilityExceptionForm.available' })}
        value="available"
        checkedClassName={css.checkedAvailable}
        showAsRequired={pristine}
      />
      <FieldRadioButton
        id={`${idPrefix}.not-available`}
        name="availability"
        label={intl.formatMessage({
          id: 'EditListingAvailabilityExceptionForm.notAvailable',
        })}
        value="not-available"
        checkedClassName={css.checkedNotAvailable}
        showAsRequired={pristine}
      />
    </div>
  );
};

export default AvailabilitySingleSeatSelector;