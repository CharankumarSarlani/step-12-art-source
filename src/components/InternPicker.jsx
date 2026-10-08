import { useEffect, useRef, useState } from 'react';
import { FIELD_LIMITS } from '../../shared/artwork-rules.js';
import { cohortName, INTERN_NAMES } from '../../shared/intern-cohort.js';

export default function InternPicker() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const matches = INTERN_NAMES.filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    function closeOutside(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      document.getElementById(`intern-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  function select(name) {
    setQuery(name);
    inputRef.current.setCustomValidity('');
    inputRef.current.focus();
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === 'Tab' || event.key === 'Escape') {
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopPropagation();
      }
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => {
        if (!matches.length) return -1;
        return event.key === 'ArrowDown'
          ? Math.min(index + 1, matches.length - 1)
          : index <= 0
          ? matches.length - 1
          : index - 1;
      });
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      const name = matches[activeIndex] || (matches.length === 1 ? matches[0] : null);
      if (name) select(name);
    }
  }

  return (
    <div className="intern-picker" ref={containerRef}>
      <input
        ref={inputRef}
        id="artist-name"
        name="name"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls="intern-options"
        aria-activedescendant={
          open && activeIndex >= 0 ? `intern-option-${activeIndex}` : undefined
        }
        placeholder="Tap to search and select your name"
        autoComplete="off"
        required
        maxLength={FIELD_LIMITS.name}
        value={query}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          setOpen(true);
          setActiveIndex(-1);
          event.target.setCustomValidity(
            value && !cohortName(value) ? 'Select a name from the list.' : '',
          );
        }}
      />
      {open && (
        <div
          id="intern-options"
          className="intern-options"
          role="listbox"
          aria-label="Intern names"
        >
          {matches.map((name, index) => (
            <button
              key={name}
              id={`intern-option-${index}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              tabIndex={-1}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
          {!matches.length && <p role="status">No matching names. Try another spelling.</p>}
        </div>
      )}
    </div>
  );
}
