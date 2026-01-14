import React from 'react';
import { Form as FinalForm, Field } from 'react-final-form';
import arrayMutators from 'final-form-arrays';
import classNames from 'classnames';

// Import configs and util modules
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';

// Import shared components
import { Button, Form, ListingCardThumbnail, H5 } from '../../../../components';

import { colorSchemes } from '../../../../util/types';

// Import modules from this directory
import css from './EditListingStyleForm.module.css';

// A `cardStyle` attribute is stored in the listing extended data. This value is used to select the correct background
// style when rendering the listing card. The colorSchemeMap object maps the value stored in extended data (cardStyle)
// to a color value. This color is used to fill the radio button on the StyleForm page. See also types.js and ListingCardThumbnail.module.css
// if you are modifying this map.
const colorSchemeMap = {
  white: '--colorWhite',
  grey: '--colorGrey50',
  black: '--colorBlack',
  'main-brand': '--marketplaceColor',
  'primary-button': '--colorPrimaryButton',
};

const colorForScreenReader = (value: string) => {
  return value === 'main-brand' ? 'brand' : value === 'primary-button' ? 'button' : value;
};

interface FieldCardStyleProps {
  className?: string;
  id: string;
  value: string;
  name: string;
}

const FieldCardStyle = (props: FieldCardStyleProps) => {
  const { className, id, value, name } = props;
  const intl = useIntl();

  return (
    <span className={css.fieldCardStyle}>
      <Field
        id={id}
        name={name}
        type="radio"
        value={value}
        className={css.radioButtonInput}
        component="input"
        aria-label={intl.formatMessage(
          { id: 'EditListingStyleForm.screenreader.chooseCardStyle' },
          { option: colorForScreenReader(value) }
        )}
      />
      <label htmlFor={id} className={css.radioButtonLabel}>
        <div className={css.radioButtonIcon}>
          <div
            className={css.radioButtonBaseStyle}
            style={{ backgroundColor: `var(${colorSchemeMap[value as keyof typeof colorSchemeMap]})` }}
          ></div>
        </div>
      </label>
    </span>
  );
};

// NOTE: PublishListingError is here since Style panel is the last visible panel
// before creating a new listing. If that order is changed, these should be changed too.
// Create and show listing errors are shown above submit button
interface PublishListingErrorProps {
  error?: any;
}

const PublishListingError = (props: PublishListingErrorProps) => {
  return props.error ? (
    <p className={css.error}>
      <FormattedMessage id="EditListingStyleForm.publishListingFailed" />
    </p>
  ) : null;
};

interface UpdateListingErrorProps {
  error?: any;
}

const UpdateListingError = (props: UpdateListingErrorProps) => {
  return props.error ? (
    <p className={css.error}>
      <FormattedMessage id="EditListingStyleForm.updateFailed" />
    </p>
  ) : null;
};

interface EditListingStyleFormProps {
  listingTitle: string;
  formId?: string;
  className?: string;
  fetchErrors?: any;
  handleSubmit?: (values: any) => void;
  onSubmit?: (values: any) => Promise<any>;
  initialValues?: any;
  disabled?: boolean;
  ready?: boolean;
  saveActionMsg?: string;
  updated?: boolean;
  updateInProgress?: boolean;
  values?: any;
}

export const EditListingStyleForm = (props: EditListingStyleFormProps) => {
  const { listingTitle } = props;

  return (
    <FinalForm
      {...props}
      onSubmit={props.onSubmit || (() => Promise.resolve({}))}
      mutators={{ ...arrayMutators }}
      render={(formRenderProps: any) => {
        const {
          formId = 'EditListingStyleForm',
          form,
          className,
          fetchErrors,
          handleSubmit,
          ready,
          saveActionMsg,
          updated,
          updateInProgress,
          values,
        } = formRenderProps;
        const classes = classNames(css.root, className);
        const { publishListingError, updateListingError } = fetchErrors || {};

        const submitInProgress = updateInProgress;
        const submitReady = updated || ready;
        const submitDisabled = submitInProgress;

        const fieldOptions = colorSchemes.map(colorScheme => {
          return (
            <FieldCardStyle
              id={`${formId}.Option.${colorScheme}`}
              key={`${formId}.Option.${colorScheme}`}
              value={colorScheme}
              name="cardStyle"
            />
          );
        });

        return (
          <Form className={classes} onSubmit={handleSubmit}>
            <div className={css.radioButtonsContainer}>{fieldOptions}</div>
            <H5 as="h2" className={css.previewText}>
              <FormattedMessage id="EditListingStyleForm.preview" />
            </H5>
            <ListingCardThumbnail
              width={366}
              height={275}
              style={values.cardStyle}
              listingTitle={listingTitle}
              className={css.aspectRatioWrapper}
            ></ListingCardThumbnail>

            <PublishListingError error={publishListingError} />
            <UpdateListingError error={updateListingError} />

            <Button
              className={css.submitButton}
              inProgress={submitInProgress}
              ready={submitReady}
              disabled={submitDisabled}
              type="submit"
            >
              {saveActionMsg}
            </Button>
          </Form>
        );
      }}
    />
  );
};

export default EditListingStyleForm;