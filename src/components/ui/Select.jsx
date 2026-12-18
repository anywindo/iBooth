import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

function extractOptionsFromChildren(children, result = []) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      extractOptionsFromChildren(child.props.children, result);
      return;
    }
    if (child.type === 'option') {
      const value = child.props.value !== undefined ? child.props.value : child.props.children;
      result.push({
        value,
        label: child.props.children,
        disabled: Boolean(child.props.disabled),
      });
      return;
    }
    if (child.props?.children) {
      extractOptionsFromChildren(child.props.children, result);
    }
  });
  return result;
}

export function Select({
  value,
  onChange,
  children,
  options,
  placeholder,
  disabled = false,
  className = '',
  style = {},
  menuClassName = '',
  variant = 'default',
  'aria-label': ariaLabel,
  ...props
}) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState({ left: 0, top: 0, width: 140, maxHeight: 260, openUp: false });

  const normalizedOptions = useMemo(() => {
    if (Array.isArray(options)) {
      return options.map((opt) =>
        typeof opt === 'object' && opt !== null
          ? { value: opt.value, label: opt.label ?? opt.value, disabled: Boolean(opt.disabled) }
          : { value: opt, label: String(opt), disabled: false }
      );
    }
    return extractOptionsFromChildren(children);
  }, [options, children]);

  const selectedIndex = useMemo(
    () => normalizedOptions.findIndex((opt) => String(opt.value) === String(value)),
    [normalizedOptions, value]
  );
  const selectedOption = selectedIndex >= 0 ? normalizedOptions[selectedIndex] : null;

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const gap = 6;

    const width = Math.min(Math.max(rect.width, 110), vw - margin * 2);
    const left = Math.min(Math.max(rect.left, margin), vw - width - margin);

    const spaceBelow = vh - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const estimatedHeight = Math.min(normalizedOptions.length * 38 + 12, 280);
    const openUp = spaceBelow < Math.min(estimatedHeight, 160) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(280, openUp ? spaceAbove : spaceBelow));

    const actualMenuHeight = menuRef.current ? Math.min(menuRef.current.scrollHeight + 10, maxHeight) : Math.min(estimatedHeight, maxHeight);
    const top = openUp
      ? Math.max(margin, rect.top - gap - actualMenuHeight)
      : Math.min(rect.bottom + gap, vh - actualMenuHeight - margin);

    setMenuPos({
      left: Math.round(left),
      top: Math.round(top),
      width: Math.round(width),
      maxHeight: Math.round(maxHeight),
      openUp,
    });
  }, [normalizedOptions.length]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) return;
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handlePointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, selectedIndex, updateMenuPosition]);

  const handleSelectOption = (opt) => {
    if (!opt || opt.disabled) return;
    onChange?.({ target: { value: opt.value } });
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (e.key === 'Tab') {
      setIsOpen(false);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (highlightedIndex >= 0 && normalizedOptions[highlightedIndex]) {
        handleSelectOption(normalizedOptions[highlightedIndex]);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((prev) => {
          let next = prev + 1;
          while (next < normalizedOptions.length && normalizedOptions[next]?.disabled) next += 1;
          return next < normalizedOptions.length ? next : prev;
        });
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((prev) => {
          let next = prev - 1;
          while (next >= 0 && normalizedOptions[next]?.disabled) next -= 1;
          return next >= 0 ? next : prev;
        });
      }
    }
  };

  const isCamera = variant === 'camera';

  return (
    <>
      <button
        {...props}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        className={`custom-select-trigger ${isCamera ? 'is-camera' : ''} ${isOpen ? 'is-open' : ''} ${className}`}
        style={style}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
      >
        <span className="custom-select-value">
          {selectedOption ? selectedOption.label : placeholder ?? ''}
        </span>
        <ChevronDown size={15} className="custom-select-chevron" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                role="listbox"
                aria-label={ariaLabel}
                className={`custom-select-menu ${isCamera ? 'is-camera' : ''} ${menuClassName}`}
                style={{
                  left: menuPos.left,
                  top: menuPos.top,
                  width: menuPos.width,
                  maxHeight: menuPos.maxHeight,
                }}
                initial={{ opacity: 0, y: menuPos.openUp ? 4 : -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: menuPos.openUp ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                onKeyDown={handleKeyDown}
              >
                {normalizedOptions.map((opt, idx) => {
                  const isSelected = String(opt.value) === String(value);
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={`${String(opt.value)}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      className={`custom-select-option ${isSelected ? 'is-selected' : ''} ${isHighlighted ? 'is-highlighted' : ''}`}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelectOption(opt)}
                    >
                      <span className="custom-select-option-label">{opt.label}</span>
                      {isSelected && <Check size={14} className="custom-select-check" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
