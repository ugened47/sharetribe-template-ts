import React from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';

import { Form, PrimaryButton } from '../..';

import css from './InquiryWithoutPaymentForm.module.css';

interface FormRenderProps {
  formId?: string;
  className?: string;
  rootClassName?: string;
  handleSubmit: (values: any) => void;
  isOwnListing?: boolean;
  finePrintComponent?: React.ComponentType<any>;
}

const renderForm = (formRenderProps: FormRenderProps) => {
  const {
    formId,
    className,
    rootClassName,
    handleSubmit,
    isOwnListing,
    finePrintComponent: FinePrint,
  } = formRenderProps;
  const classes = classNames(rootClassName || css.root, className);

  return (
    <Form id={formId} onSubmit={handleSubmit} className={classes}>
      <div className={css.submitButton}>
        <PrimaryButton type="submit">
          <FormattedMessage id="InquiryWithoutPaymentForm.ctaButton" />
        </PrimaryButton>
        {FinePrint && <FinePrint isOwnListing={isOwnListing} omitYouWontBeChargedMessage={true} />}
      </div>
    </Form>
  );
};

/**
 * A form for sending an inquiry without payment.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.rootClassName] - Custom class that overrides the default class for the root element
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} props.formId - The ID of the form
 * @param {Function} props.onSubmit - The function to handle the form submission
 * @returns {JSX.Element}
 */
interface InquiryWithoutPaymentFormProps {
  rootClassName?: string;
  className?: string;
  formId?: string;
  onSubmit: (values: any) => void;
  isOwnListing?: boolean;
  finePrintComponent?: React.ComponentType<any>;
}

const InquiryWithoutPaymentForm: React.FC<InquiryWithoutPaymentFormProps> = props => {
  const intl = useIntl();
  const initialValues = {};

  return <FinalForm initialValues={initialValues} {...props} intl={intl} render={renderForm} />;
};

export default InquiryWithoutPaymentForm;
