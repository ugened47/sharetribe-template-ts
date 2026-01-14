/*
 * Renders a group of checkboxes that can be used to select
 * multiple values from a set of options.
 *
 * The corresponding component when rendering the selected
 * values is PropertyGroup.
 *
 */

import React, { ReactNode } from 'react';
import classNames from 'classnames';
import { FieldArray } from 'react-final-form-arrays';
import { FieldCheckbox, ValidationError } from '../../components';

import css from './FieldCheckboxGroup.module.css';

export interface CheckboxGroupOption {
  key: string;
  label: string;
}

interface FieldCheckboxRendererProps {
  className?: string;
  rootClassName?: string;
  label?: ReactNode;
  optionLabelClassName?: string;
  twoColumns?: boolean;
  id?: string;
  fields: {
    name: string;
    length: number;
    pop: () => void;
    push: (value: any) => void;
    remove: (index: number) => void;
    insert: (index: number, value: any) => void;
    swap: (indexA: number, indexB: number) => void;
    move: (from: number, to: number) => void;
    forEach: (callback: (name: string, index: number) => void) => void;
    map: (callback: (name: string, index: number) => any) => any[];
    value: any[];
  };
  options: CheckboxGroupOption[];
  meta?: {
    touched?: boolean;
    error?: ReactNode;
    valid?: boolean;
    invalid?: boolean;
  };
}

const FieldCheckboxRenderer = (props: FieldCheckboxRendererProps) => {
  const {
    className,
    rootClassName,
    label,
    optionLabelClassName,
    twoColumns,
    id,
    fields,
    options,
    meta,
  } = props;

  const classes = classNames(rootClassName || css.root, className);
  const listClasses = twoColumns ? classNames(css.list, css.twoColumns) : css.list;
  const Tag = label ? 'fieldset' : 'div';

  return (
    <Tag className={classes}>
      {label ? <legend>{label}</legend> : null}
      <ul className={listClasses}>
        {options.map((option, index) => {
          const fieldId = `${id}.${option.key}`;
          const textClassName = optionLabelClassName;
          const textClassNameMaybe = textClassName ? { textClassName } : {};
          return (
            <li key={fieldId} className={css.item}>
              <FieldCheckbox
                id={fieldId}
                name={fields.name}
                label={option.label}
                value={option.key}
                {...textClassNameMaybe}
              />
            </li>
          );
        })}
      </ul>
      <ValidationError fieldMeta={{ ...meta }} />
    </Tag>
  );
};

// Note: name and component are required fields for FieldArray.
// Component-prop we define in this file, name needs to be passed in

/**
 * Final Form Field containing checkbox group.
 * Renders a group of checkboxes that can be used to select
 * multiple values from a set of options.
 *
 * The corresponding component when rendering the selected
 * values is PropertyGroup.
 *
 * @component
 * @param {Object} props
 * @param {string} props.name this is required for FieldArray (Final Form component)
 * @param {string?} props.className add more style rules in addition to components own css.root
 * @param {string?} props.rootClassName overwrite components own css.root
 * @param {string?} props.optionLabelClassName given to each option
 * @param {string} props.id givent to input
 * @param {ReactNode} props.label the label for the checkbox group
 * @param {Array<CheckboxGroupOption>} props.options E.g. [{ key, label }]
 * @param {boolean} props.twoColumns
 * @returns {JSX.Element} Final Form Field containing multiple checkbox inputs
 */
interface FieldCheckboxGroupProps {
  name: string;
  className?: string;
  rootClassName?: string;
  optionLabelClassName?: string;
  id: string;
  label?: ReactNode;
  options: CheckboxGroupOption[];
  twoColumns?: boolean;
  validate?: (value: any) => any;
}

const FieldCheckboxGroup = (props: FieldCheckboxGroupProps) => <FieldArray component={FieldCheckboxRenderer as any} {...(props as any)} />;

export default FieldCheckboxGroup;
