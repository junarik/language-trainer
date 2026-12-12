import React from 'react';
import './card.css';

// A surface, not a feature controller. Choose the semantic element at the call site.
export function Card({ as: Element = 'div', className = '', children, ...props }) {
  return (
    <Element {...props} className={['lt-card', className].filter(Boolean).join(' ')}>
      {children}
    </Element>
  );
}
