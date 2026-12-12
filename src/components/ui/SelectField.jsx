import React, { forwardRef } from 'react';
import './select-field.css';

// The caller supplies localized labels and native options/optgroups. Keep the
// native change event, keyboard navigation and form behavior intact.
export const SelectField = forwardRef(function SelectField({
  label,
  children,
  className = '',
  ...props
}, ref) {
  return (
    <label className="lt-select-field">
      <span>{label}</span>
      <select {...props} ref={ref} className={['lt-select-field-control', className].filter(Boolean).join(' ')}>
        {children}
      </select>
    </label>
  );
});
