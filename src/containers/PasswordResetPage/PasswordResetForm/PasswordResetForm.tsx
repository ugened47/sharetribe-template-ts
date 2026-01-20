import React from 'react';
import { Form as FinalForm, FormRenderProps } from 'react-final-form';
import classNames from 'classnames';
import { IntlShape } from 'react-intl';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import * as validators from '../../../util/validators';

import { Form, PrimaryButton, FieldTextInput } from '../../../components';

import css from './PasswordResetForm.module.css';

interface PasswordResetFormProps {
  formId?: string;
  rootClassName?: string;
  className?: string;
  inProgress?: boolean;
  onSubmit?: (values: any) => void;
  handleSubmit?: (values: any) => void;
  invalid?: boolean;
}

interface PasswordResetFormInnerProps extends FormRenderProps {
  formId?: string;
  rootClassName?: string;
  className?: string;
  inProgress?: boolean;
  intl: IntlShape;
}

const PasswordResetFormInner: React.FC<PasswordResetFormInnerProps> = (fieldRenderProps) => {
  const {
    rootClassName,
    className,
    formId,
    handleSubmit,
    inProgress = false,
    invalid,
    intl,
  } = fieldRenderProps;

  // password
  const passwordLabel = intl.formatMessage({
    id: 'PasswordResetForm.passwordLabel',
  });
  const passwordPlaceholder = intl.formatMessage({
    id: 'PasswordResetForm.passwordPlaceholder',
  });
  const passwordRequiredMessage = intl.formatMessage({
    id: 'PasswordResetForm.passwordRequired',
  });
  const passwordMinLengthMessage = intl.formatMessage(
    {
      id: 'PasswordResetForm.passwordTooShort',
    },
    {
      minLength: validators.PASSWORD_MIN_LENGTH,
    }
  );
  const passwordMaxLengthMessage = intl.formatMessage(
    {
      id: 'PasswordResetForm.passwordTooLong',
    },
    {
      maxLength: validators.PASSWORD_MAX_LENGTH,
    }
  );
  const passwordRequired = validators.requiredStringNoTrim(passwordRequiredMessage);
  const passwordMinLength = validators.minLength(
    passwordMinLengthMessage,
    validators.PASSWORD_MIN_LENGTH
  );
  const passwordMaxLength = validators.maxLength(
    passwordMaxLengthMessage,
    validators.PASSWORD_MAX_LENGTH
  );

  const classes = classNames(rootClassName || css.root, className);

  const submitInProgress = inProgress;
  const submitDisabled = invalid || submitInProgress;

  return (
    <Form className={classes} onSubmit={handleSubmit}>
      <FieldTextInput
        className={css.password}
        type="password"
        id={formId ? `${formId}.password` : 'password'}
        name="password"
        autoComplete="new-password"
        label={passwordLabel}
        placeholder={passwordPlaceholder}
        validate={validators.composeValidators(
          passwordRequired,
          passwordMinLength,
          passwordMaxLength
        )}
      />
      <PrimaryButton type="submit" inProgress={submitInProgress} disabled={submitDisabled}>
        <FormattedMessage id="PasswordResetForm.submitButtonText" />
      </PrimaryButton>
    </Form>
  );
};

/**
 * The reset-password form.
 *
 * @param {PasswordResetFormProps} props
 * @returns {JSX.Element} Reset-password form component
 */
const PasswordResetForm = (props: PasswordResetFormProps) => {
  const intl = useIntl();
  const { onSubmit, inProgress, formId, rootClassName, className } = props;
  return (
    <FinalForm
      onSubmit={onSubmit || (() => {})}
      render={(fieldRenderProps: any) => (
        <PasswordResetFormInner
          {...fieldRenderProps}
          intl={intl}
          inProgress={inProgress}
          formId={formId}
          rootClassName={rootClassName}
          className={className}
        />
      )}
    />
  );
};

export default PasswordResetForm;