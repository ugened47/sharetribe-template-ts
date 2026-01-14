import React, { Component } from 'react';
import classNames from 'classnames';
import { withDimensions } from '../../util/uiHelpers';

import Handle from './Handle';
import Track from './Track';
import css from './RangeSlider.module.css';

interface Dimensions {
  width: number;
  height: number;
}

interface RangeSliderComponentProps {
  dimensions: Dimensions;
  handles: number[];
  min?: number;
  max?: number;
  step?: number;
  ariaLabels?: string[];
  onChange: (handles: number[]) => void;
}

interface RangeSliderComponentState {
  activeHandle: number;
}

class RangeSliderComponent extends Component<RangeSliderComponentProps, RangeSliderComponentState> {
  constructor(props: RangeSliderComponentProps) {
    super(props);

    const { min, max, handles } = props;
    handles.forEach((h, index) => {
      if (h < min! || h > max! || (index < handles.length - 1 && h > handles[index + 1])) {
        throw new Error(
          'RangeSlider error: handles need to be given in ascending order and they need to be within min and max values'
        );
      }
    });

    this.state = { activeHandle: 0 };

    this.toPosition = this.toPosition.bind(this);
    this.toValue = this.toValue.bind(this);
    this.changeActive = this.changeActive.bind(this);
    this.onChange = this.onChange.bind(this);
  }

  toPosition(value: number): number {
    const { dimensions, min = 0, max = 10000000 } = this.props;
    const width = dimensions.width;
    const valueOffset = value - min;
    const scale = max - min;
    return Math.round((valueOffset / scale) * width);
  }

  toValue(position: number): number {
    const { dimensions, min = 0, max = 10000000, step = 1 } = this.props;
    const width = dimensions.width;
    const scale = max - min;
    const value = Math.round((position / width) * scale) + min;
    return Math.ceil(value / step) * step;
  }

  changeActive(index: number): void {
    this.setState({ activeHandle: index });
  }

  onChange(position: number, handleIndex: number): void {
    this.props.onChange(Object.assign([...this.props.handles], { [handleIndex]: position }));
  }

  render(): React.ReactNode {
    const { handles, min = 0, max = 10000000, ariaLabels = [] } = this.props;

    return (
      <Track handles={handles} valueToPosition={this.toPosition}>
        {handles.map((h, index) => {
          const classes = classNames({ [css.activeHandle]: this.state.activeHandle === index });
          return (
            <Handle
              key={index}
              className={classes}
              value={h}
              min={index === 0 ? min : handles[index - 1]}
              max={index === handles.length - 1 ? max : handles[index + 1]}
              ariaLabel={ariaLabels[index]}
              valueToPosition={this.toPosition}
              positionToValue={this.toValue}
              changeActive={() => this.changeActive(index)}
              onChange={value => this.onChange(value, index)}
            />
          );
        })}
      </Track>
    );
  }
}

const RangeSliderComponentWithDimensions = withDimensions(RangeSliderComponent);

/**
 * A component that renders a range slider.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.rootClassName] - Custom class that overrides the default class for the root element
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {Array<number>} props.handles - The handles to render
 * @param {number} props.min - The minimum value of the range slider
 * @param {number} props.max - The maximum value of the range slider
 * @param {number} props.step - The step value of the range slider
 * @returns {JSX.Element}
 */
interface RangeSliderProps {
  rootClassName?: string;
  className?: string;
  handles: number[];
  min?: number;
  max?: number;
  step?: number;
  ariaLabels?: string[];
  onChange: (handles: number[]) => void;
}

const RangeSlider = (props: RangeSliderProps) => {
  const { rootClassName, className, ...rest } = props;
  const classes = classNames(rootClassName || css.root, className);
  return (
    <div className={classes}>
      <RangeSliderComponentWithDimensions {...rest} />
    </div>
  );
};

export default RangeSlider;
