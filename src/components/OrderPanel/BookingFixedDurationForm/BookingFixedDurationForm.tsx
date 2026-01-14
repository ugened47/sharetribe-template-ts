import React, { useState, FC, ReactNode } from 'react';
import { Form as FinalForm, FormRenderProps } from 'react-final-form';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { timestampToDate } from '../../../util/dates';
import { BOOKING_PROCESS_NAME } from '../../../transactions/transaction';
import type { Money } from '../../../util/sdkLoader';

import { Form, H6, PrimaryButton, FieldSelect } from '../../../components';

import EstimatedCustomerBreakdownMaybe from '../EstimatedCustomerBreakdownMaybe';
import FieldDateAndTimeInput from './FieldDateAndTimeInput';

import FetchLineItemsError from '../FetchLineItemsError/FetchLineItemsError';

import css from './BookingFixedDurationForm.module.css';

interface PriceVariant {
  name: string;
  bookingLengthInMinutes: number;
  price?: typeof Money;
}

interface FormValues {
  bookingStartTime?: string;
  bookingEndTime?: string;
  bookingStartDate?: Date;
  seats?: number | string;
  priceVariantName?: string;
}

interface LineItem {
  code: string;
  unitPrice?: typeof Money;
  quantity?: number;
  lineTotal?: typeof Money;
}

interface MonthlyTimeSlots {
  [key: string]: {
    timeSlots?: Array<{
      attributes: {
        start: Date;
        end: Date;
        seats: number;
      };
    }>;
    fetchTimeSlotsInProgress?: boolean;
    fetchTimeSlotsError?: Error;
  };
}

interface HandleFetchLineItemsProps {
  listingId: string;
  isOwnListing: boolean;
  fetchLineItemsInProgress: boolean;
  onFetchTransactionLineItems: (params: {
    orderData: {
      bookingStart: Date;
      bookingEnd: Date;
      seats?: number;
      priceVariantName?: string;
    };
    listingId: string;
    isOwnListing: boolean;
  }) => void;
  seatsEnabled: boolean;
}

const handleFetchLineItems = (props: HandleFetchLineItemsProps) => (formValues: { values?: FormValues }) => {
  const {
    listingId,
    isOwnListing,
    fetchLineItemsInProgress,
    onFetchTransactionLineItems,
    seatsEnabled,
  } = props;
  const { bookingStartTime, bookingEndTime, seats, priceVariantName } = formValues.values || {};
  const startDate = bookingStartTime ? timestampToDate(bookingStartTime) : null;
  const endDate = bookingEndTime ? timestampToDate(bookingEndTime) : null;

  const isStartBeforeEnd = bookingStartTime && bookingEndTime && bookingStartTime < bookingEndTime;
  const seatsMaybe = seatsEnabled && seats && seats > 0 ? { seats: parseInt(String(seats), 10) } : {};

  const priceVariantMaybe = priceVariantName ? { priceVariantName } : {};

  if (startDate && endDate && isStartBeforeEnd && !fetchLineItemsInProgress) {
    const orderData = {
      bookingStart: startDate,
      bookingEnd: endDate,
      ...seatsMaybe,
      ...priceVariantMaybe,
    };
    onFetchTransactionLineItems({
      orderData,
      listingId,
      isOwnListing,
    });
  }
};

const onPriceVariantChange = (props: { form: any; seatsEnabled?: boolean }) => (value: string) => {
  const { form: formApi, seatsEnabled } = props;

  formApi.batch(() => {
    formApi.change('bookingStartDate', null);
    formApi.change('bookingStartTime', null);
    formApi.change('bookingEndTime', null);
    if (seatsEnabled) {
      formApi.change('seats', 1);
    }
  });
};

export interface BookingFixedDurationFormProps {
  rootClassName?: string;
  className?: string;
  formId?: string;
  price: typeof Money;
  listingId: string;
  isOwnListing: boolean;
  lineItemUnitType?: string;
  onSubmit?: (values: FormValues) => void;
  monthlyTimeSlots?: MonthlyTimeSlots;
  timeSlotsForDate?: (date: Date) => unknown[];
  onFetchTimeSlots?: (params: {
    listingId: string;
    start?: Date;
    end?: Date;
  }) => void;
  onFetchTransactionLineItems: (params: {
    orderData: {
      bookingStart?: Date;
      bookingEnd?: Date;
      seats?: number;
      priceVariantName?: string;
    };
    listingId: string;
    isOwnListing: boolean;
  }) => void;
  timeZone?: string;
  lineItems?: LineItem[];
  fetchLineItemsInProgress: boolean;
  fetchLineItemsError?: Error;
  dayCountAvailableForBooking: number;
  startDatePlaceholder?: string;
  startTimeInterval?: number;
  marketplaceName: string;
  payoutDetailsWarning?: ReactNode;
  finePrintComponent?: FC<{ payoutDetailsWarning?: ReactNode; isOwnListing: boolean }>;
  seatsEnabled?: boolean;
  isPriceVariationsInUse?: boolean;
  priceVariants?: PriceVariant[];
  priceVariantFieldComponent?: FC<{
    priceVariants: PriceVariant[];
    priceVariantName?: string;
    onPriceVariantChange: (value: string) => void;
    disabled?: boolean;
  }>;
  preselectedPriceVariant?: PriceVariant;
  isPublishedListing?: boolean;
}

/**
 * A form for selecting booking time with fixed duration.
 */
export const BookingFixedDurationForm: FC<BookingFixedDurationFormProps> = (props) => {
  const intl = useIntl();
  const {
    rootClassName,
    className,
    price: unitPrice,
    dayCountAvailableForBooking,
    marketplaceName,
    seatsEnabled = false,
    isPriceVariationsInUse = false,
    priceVariants = [],
    priceVariantFieldComponent: PriceVariantFieldComponent,
    preselectedPriceVariant,
    isPublishedListing = true,
    ...rest
  } = props;

  const [seatsOptions, setSeatsOptions] = useState<number[]>([1]);
  const initialValuesMaybe =
    priceVariants.length > 1 && preselectedPriceVariant
      ? { initialValues: { priceVariantName: preselectedPriceVariant?.name } }
      : priceVariants.length === 1
      ? { initialValues: { priceVariantName: priceVariants?.[0]?.name || undefined } }
      : {};

  const minDurationStartingInInterval = priceVariants.reduce((min, priceVariant) => {
    return Math.min(min, priceVariant.bookingLengthInMinutes);
  }, Number.MAX_SAFE_INTEGER);
  const classes = classNames(rootClassName || css.root, className);

  return (
    <FinalForm
      {...initialValuesMaybe}
      {...rest}
      unitPrice={unitPrice}
      onSubmit={() => {}}
      render={(formRenderProps: FormRenderProps<FormValues> & {
        startDatePlaceholder?: string;
        listingId?: string;
        startTimeInterval?: number;
        monthlyTimeSlots?: MonthlyTimeSlots;
        timeSlotsForDate?: (date: Date) => unknown[];
        onFetchTimeSlots?: (params: {
          listingId: string;
          start?: Date;
          end?: Date;
        }) => void;
        timeZone?: string;
        lineItems?: LineItem[];
        fetchLineItemsInProgress?: boolean;
        fetchLineItemsError?: Error;
        payoutDetailsWarning?: ReactNode;
        isOwnListing?: boolean;
        finePrintComponent?: FC<{ payoutDetailsWarning?: ReactNode; isOwnListing: boolean }>;
      }) => {
        const {
          startDatePlaceholder,
          form,
          pristine,
          handleSubmit,
          listingId,
          startTimeInterval,
          values,
          monthlyTimeSlots,
          timeSlotsForDate,
          onFetchTimeSlots,
          timeZone,
          lineItems,
          fetchLineItemsInProgress = false,
          fetchLineItemsError,
          payoutDetailsWarning,
          isOwnListing = false,
          finePrintComponent: FinePrint,
        } = formRenderProps;

        const startTime = values?.bookingStartTime ? values.bookingStartTime : null;
        const endTime = values?.bookingEndTime ? values.bookingEndTime : null;
        const startDate = startTime ? timestampToDate(startTime) : null;
        const endDate = endTime ? timestampToDate(endTime) : null;
        const priceVariantName = values?.priceVariantName || null;

        const breakdownData =
          startDate && endDate
            ? {
                startDate,
                endDate,
              }
            : null;

        const showEstimatedBreakdown =
          breakdownData && lineItems && !fetchLineItemsInProgress && !fetchLineItemsError;

        const onHandleFetchLineItems = handleFetchLineItems({
          listingId: listingId || '',
          isOwnListing,
          fetchLineItemsInProgress,
          onFetchTransactionLineItems: props.onFetchTransactionLineItems,
          seatsEnabled: seatsEnabled || false,
        });
        const submitDisabled = isPriceVariationsInUse && !isPublishedListing;

        return (
          <Form onSubmit={handleSubmit} className={classes} enforcePagePreloadFor="CheckoutPage">
            {PriceVariantFieldComponent ? (
              <PriceVariantFieldComponent
                priceVariants={priceVariants}
                priceVariantName={priceVariantName || undefined}
                onPriceVariantChange={onPriceVariantChange({ form, seatsEnabled })}
                disabled={!isPublishedListing}
              />
            ) : null}

            {monthlyTimeSlots && timeZone ? (
              <FieldDateAndTimeInput
                seatsEnabled={seatsEnabled}
                setSeatsOptions={setSeatsOptions}
                startDateInputProps={{
                  label: intl.formatMessage({ id: 'BookingFixedDurationForm.bookingStartTitle' }),
                  placeholderText: startDatePlaceholder,
                }}
                className={css.bookingDates}
                listingId={listingId || ''}
                startTimeInterval={startTimeInterval}
                onFetchTimeSlots={onFetchTimeSlots}
                monthlyTimeSlots={monthlyTimeSlots}
                timeSlotsForDate={timeSlotsForDate}
                minDurationStartingInInterval={minDurationStartingInInterval}
                values={values}
                priceVariants={priceVariants}
                intl={intl}
                form={form}
                pristine={pristine}
                disabled={isPriceVariationsInUse && !priceVariantName}
                timeZone={timeZone}
                dayCountAvailableForBooking={dayCountAvailableForBooking}
                handleFetchLineItems={onHandleFetchLineItems}
              />
            ) : null}
            {seatsEnabled ? (
              <FieldSelect
                name="seats"
                id="seats"
                disabled={!startTime}
                showLabelAsDisabled={!startTime}
                label={intl.formatMessage({ id: 'BookingFixedDurationForm.seatsTitle' })}
                className={css.fieldSeats}
              >
                <option disabled value="">
                  {intl.formatMessage({ id: 'BookingFixedDurationForm.seatsPlaceholder' })}
                </option>
                {seatsOptions.map(s => (
                  <option value={s} key={s}>
                    {s}
                  </option>
                ))}
              </FieldSelect>
            ) : null}

            {showEstimatedBreakdown ? (
              <div className={css.priceBreakdownContainer}>
                <H6 as="h3" className={css.bookingBreakdownTitle}>
                  <FormattedMessage id="BookingFixedDurationForm.priceBreakdownTitle" />
                </H6>
                <hr className={css.totalDivider} />
                <EstimatedCustomerBreakdownMaybe
                  breakdownData={breakdownData}
                  lineItems={lineItems as any}
                  timeZone={timeZone || ''}
                  currency={(unitPrice as any).currency}
                  marketplaceName={marketplaceName}
                  processName={BOOKING_PROCESS_NAME}
                />
              </div>
            ) : null}

            <FetchLineItemsError error={fetchLineItemsError} />

            <div className={css.submitButton}>
              <PrimaryButton
                type="submit"
                inProgress={fetchLineItemsInProgress}
                disabled={submitDisabled}
              >
                <FormattedMessage id="BookingFixedDurationForm.requestToBook" />
              </PrimaryButton>
            </div>

            {FinePrint && <FinePrint payoutDetailsWarning={payoutDetailsWarning} isOwnListing={isOwnListing} />}
          </Form>
        );
      }}
    />
  );
};

export default BookingFixedDurationForm;
