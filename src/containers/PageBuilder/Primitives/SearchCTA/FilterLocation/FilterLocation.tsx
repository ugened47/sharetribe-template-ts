import React, { useRef, useState } from 'react';
import { Field } from 'react-final-form';
import { useIntl, IntlShape } from '../../../../../util/reactIntl';
import classNames from 'classnames';

import { LocationAutocompleteInput, IconLocation } from '../../../../../components';
import css from './FilterLocation.module.css';

interface LocationValue {
  search?: string;
  selectedPlace?: {
    address?: string;
    origin?: number[];
  };
}

interface LocationSearchFieldProps {
  inputRootClass: string;
  intl: IntlShape;
  inputRef: React.RefObject<HTMLInputElement>;
  onLocationChange: (location: LocationValue) => void;
  alignLeft?: boolean;
}

const identity = <T,>(v: T): T => v;

const CustomIconLocation: React.FC = () => {
  return <IconLocation rootClassName={css.customIconLocation} />;
};

const LocationSearchField: React.FC<LocationSearchFieldProps> = props => {
  const [isCurrentLocation, setIsCurrentLocation] = useState(false);
  const { inputRootClass, intl, inputRef, onLocationChange, alignLeft } = props;
  return (
    <Field
      name="location"
      format={identity}
      render={({ input, meta }) => {
        const { onChange, ...restInput } = input;
        const searchOnChange = (value: LocationValue) => {
          onChange(value);
          onLocationChange(value);
          if (value?.selectedPlace && value.selectedPlace.address == '') {
            setIsCurrentLocation(true);
          } else {
            setIsCurrentLocation(false);
          }
        };

        return (
          <LocationAutocompleteInput
            id="location-search-filter-location"
            className={css.customField}
            useDarkText={true}
            inputClassName={isCurrentLocation ? css.inputWithCurrentLocation : inputRootClass}
            closeOnBlur={true}
            predictionsClassName={classNames(css.predictions, {
              [css.alignLeft]: alignLeft,
            })}
            CustomIcon={CustomIconLocation}
            iconClassName={css.locationAutocompleteInputIconWrapper}
            placeholder={
              isCurrentLocation
                ? intl.formatMessage({ id: 'PageBuilder.SearchCTA.currentLocationPlaceholder' })
                : intl.formatMessage({ id: 'PageBuilder.SearchCTA.locationPlaceholder' })
            }
            inputRef={inputRef}
            input={{ ...restInput, onChange: searchOnChange }}
            meta={meta}
          />
        );
      }}
    />
  );
};

interface FilterLocationProps {
  appConfig?: any;
  onSubmit?: (values: any) => void;
  setSubmitDisabled: (disabled: boolean) => void;
  className?: string;
  rootClassName?: string;
  alignLeft?: boolean;
  isCurrentLocation?: boolean;
}

const FilterLocation: React.FC<FilterLocationProps> = props => {
  const searchInpuRef = useRef<HTMLInputElement>(null);
  const intl = useIntl();
  const {
    appConfig,
    onSubmit,
    setSubmitDisabled,
    className,
    rootClassName,
    alignLeft,
    isCurrentLocation,
    ...restOfProps
  } = props;
  const classes = classNames(rootClassName || css.root, className);

  const onChange = (location: LocationValue) => {
    if (location?.search && location.search.length > 0 && !location?.selectedPlace) {
      setSubmitDisabled(true);
    } else {
      setSubmitDisabled(false);
    }
  };

  return (
    <div className={classes}>
      <LocationSearchField
        inputRootClass={css.input}
        intl={intl}
        inputRef={searchInpuRef}
        onLocationChange={onChange}
        alignLeft={alignLeft}
      />
    </div>
  );
};

export default FilterLocation;
