import React, { forwardRef } from 'react';
import './button.css';

// Native button: callers own the action, label and accessibility state.
export const Button = forwardRef(function Button({
  children,
  variant = 'secondary',
  size = 'regular',
  type = 'button',
  className = '',
  ...props
}, ref) {
  const classes = ['lt-button', `lt-button--${variant}`, `lt-button--${size}`, className]
    .filter(Boolean).join(' ');

  return (
    <button {...props} ref={ref} type={type} className={classes}>
      {children}
    </button>
  );
});
