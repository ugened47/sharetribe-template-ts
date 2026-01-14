import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';
import arrayMutators from 'final-form-arrays';
import isEqual from 'lodash/isEqual';
import { IntlShape } from 'react-intl';

import { FormattedMessage } from '../../../util/reactIntl';
import { getPropsForCustomUserFieldInputs } from '../../../util/userHelpers';

import { Form, Button, CustomExtendedDataField } from '../../../components';

import css from './PrivateDetailsForm.module.css';

interface PrivateDetailsFormProps {
  className?: string;
  rootClassName?: string;
  formId?: string;
  currentUser: any;
  initialValues?: Record<string, any>;
  userTypeConfig?: {
    userType?: string;
  };
  userFields: any[];
  marketplaceName: string;
  onSubmit: (values: Record<string, any>) => void;
  updateInProgress: boolean;
  updateProfileError?: any;
  intl: IntlShape;
}

/**
 * PrivateDetailsForm
 *
 * @component
 */
const PrivateDetailsForm: React.FC<PrivateDetailsFormProps> = props => {
  const [submittedValues, setSubmittedValues] = useState<Record<string, any>>({});
  const { className, rootClassName, currentUser, intl, updateInProgress, updateProfileError, userFields, userTypeConfig, formId } = props;
  return (
    <FinalForm
      {...props}
      mutators={{ ...arrayMutators }}
      render={fieldRenderProps => {
        const {
          handleSubmit,
          invalid,
          pristine,
          values,
        } = fieldRenderProps;

        const submitError = updateProfileError ? (
          <div className={css.error}>
            <FormattedMessage id="PrivateDetailsForm.updateProfileFailed" />
          </div>
        ) : null;

        const classes = classNames(rootClassName || css.root, className);
        const submitInProgress = updateInProgress;
        const submittedOnce = Object.keys(submittedValues).length > 0;
        const pristineSinceLastSubmit = submittedOnce && isEqual(values, submittedValues);
        const submitDisabled = invalid || pristine || pristineSinceLastSubmit || submitInProgress;

        const userFieldProps = getPropsForCustomUserFieldInputs(
          userFields,
          intl,
          userTypeConfig?.userType,
          false
        );

        return (
          <Form
            className={classes}
            onSubmit={e => {
              setSubmittedValues(values);
              handleSubmit(e);
            }}
          >
            <div className={classNames(css.sectionContainer)}>
              {userFieldProps.map(({ key, ...fieldProps }: any) => (
                <CustomExtendedDataField key={key} {...fieldProps} formId={formId} />
              ))}
            </div>
            {submitError}
            <Button
              className={css.submitButton}
              type="submit"
              inProgress={submitInProgress}
              disabled={submitDisabled}
              ready={pristineSinceLastSubmit}
            >
              <FormattedMessage id="PrivateDetailsForm.saveChanges" />
            </Button>
          </Form>
        );
      }}
    />
  );
};

export default PrivateDetailsForm;
