import React, { Component, TextareaHTMLAttributes } from 'react';
// @ts-ignore - No type declarations available for autosize
import autosize from 'autosize';

interface ExpandingTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  [key: string]: any;
}

class ExpandingTextarea extends Component<ExpandingTextareaProps> {
  timeoutId: number | null = null;
  textarea: HTMLTextAreaElement | null = null;

  constructor(props: ExpandingTextareaProps) {
    super(props);
    this.update = this.update.bind(this);
  }

  componentDidMount() {
    // Delay the autosize initialisation so that the autosize can
    // correctly calculate the height with the textarea value
    this.timeoutId = window.setTimeout(() => {
      if (this.textarea) {
        autosize(this.textarea);

        // Listen to resize events so autosize can pick up updated CSS
        // values (like max-height) when breakpoints change.
        window.addEventListener('resize', this.update);
      }
    }, 100);
  }

  componentDidUpdate() {
    this.update();
  }

  componentWillUnmount() {
    if (this.textarea) {
      autosize.destroy(this.textarea);
    }
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
    }
    window.removeEventListener('resize', this.update);
  }

  update() {
    if (this.textarea) {
      autosize.update(this.textarea);
    }
  }

  render() {
    return (
      <textarea
        {...this.props}
        ref={textarea => {
          this.textarea = textarea;
        }}
      />
    );
  }
}

export default ExpandingTextarea;
