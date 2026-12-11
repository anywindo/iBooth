import React from 'react';
import Button from '../Button';

export function SegmentedControl({ options, value, onChange, disabled }) {
  return (
    <div style={{ 
      display: 'inline-flex', 
      alignItems: 'center', 
      opacity: disabled ? 0.5 : 1,
      pointerEvents: disabled ? 'none' : 'auto',
      transition: 'opacity 0.2s',
      margin: 0
    }}>
      {options.map((option, index) => {
        const isActive = value === option.value;
        const isFirst = index === 0;
        const isLast = index === options.length - 1;
        return (
          <Button
            key={option.value}
            variant={isActive ? 'primary' : 'default'}
            onClick={() => !disabled && onChange(option.value)}
            style={{ 
              minHeight: '32px', 
              padding: '0 16px', 
              fontWeight: isActive ? 600 : 500,
              borderTopRightRadius: isLast ? undefined : 0,
              borderBottomRightRadius: isLast ? undefined : 0,
              borderTopLeftRadius: isFirst ? undefined : 0,
              borderBottomLeftRadius: isFirst ? undefined : 0,
              marginRight: isLast ? 0 : '-1px',
              zIndex: isActive ? 1 : 0
            }}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
