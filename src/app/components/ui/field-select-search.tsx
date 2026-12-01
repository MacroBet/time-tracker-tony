"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { FieldSelectOption } from "./field-select";
import styles from "./select.module.css";

const pageSize = 40;
const number = new Intl.NumberFormat("en");

export function FieldSelectSearch({
  options,
  selected,
  initialSearch,
  onChoose,
}: {
  options: readonly FieldSelectOption[];
  selected?: string;
  initialSearch: string;
  onChoose: (value: string) => void;
}) {
  const [query, setQuery] = useState(initialSearch);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? options.filter(
          (option) =>
            option.label.toLowerCase().includes(term) ||
            option.value.toLowerCase().includes(term),
        )
      : options;
  }, [options, query]);
  const [index, setIndex] = useState(() => {
    const current = matches.findIndex(
      (option) => option.value === selected && !option.disabled,
    );
    return current >= 0
      ? current
      : Math.max(
          0,
          matches.findIndex((option) => !option.disabled),
        );
  });
  const active = Math.max(0, Math.min(index, matches.length - 1));
  const start = Math.floor(active / pageSize) * pageSize;
  const end = Math.min(start + pageSize, matches.length);
  const listId = useId();
  const search = useRef<HTMLInputElement>(null);
  const highlighted = useRef<HTMLLIElement>(null);

  useLayoutEffect(() => {
    // Scroll only the popup. Scrolling the document would move a table or a dialog behind it.
    const item = highlighted.current;
    const list = item?.parentElement;
    if (!item || !list) return;
    const rect = item.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (rect.top < viewport.top) list.scrollTop -= viewport.top - rect.top;
    if (rect.bottom > viewport.bottom)
      list.scrollTop += rect.bottom - viewport.bottom;
  }, [active, matches]);

  function move(target: number, step: number) {
    for (let next = target; next >= 0 && next < matches.length; next += step) {
      if (!matches[next].disabled) {
        setIndex(next);
        break;
      }
    }
  }
  function changePage(step: number) {
    // Keep an entirely disabled page visible for inspection.
    const next = Math.max(
      0,
      Math.min(
        start + step * pageSize,
        Math.floor((matches.length - 1) / pageSize) * pageSize,
      ),
    );
    const available = matches
      .slice(next, next + pageSize)
      .findIndex((option) => !option.disabled);
    setIndex(next + Math.max(0, available));
    search.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <div className={styles.searchBox}>
        <Search aria-hidden="true" size={16} />
        <input
          ref={search}
          type="text"
          role="combobox"
          aria-label="Search options"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={
            matches[active] ? `${listId}-${active}` : undefined
          }
          placeholder="Search options"
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            switch (event.key) {
              case "ArrowDown":
                move(active + 1, 1);
                break;
              case "ArrowUp":
                move(active - 1, -1);
                break;
              case "Home":
                move(0, 1);
                break;
              case "End":
                move(matches.length - 1, -1);
                break;
              case "PageDown":
                changePage(1);
                break;
              case "PageUp":
                changePage(-1);
                break;
              case "Enter":
                if (matches[active] && !matches[active].disabled)
                  onChoose(matches[active].value);
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
        />
      </div>
      <ul
        className={styles.results}
        id={listId}
        role="listbox"
        aria-label="Matching options"
      >
        {matches.slice(start, end).map((option, offset) => {
          const itemIndex = start + offset;
          return (
            <li
              key={option.value}
              id={`${listId}-${itemIndex}`}
              role="option"
              ref={itemIndex === active ? highlighted : undefined}
              aria-selected={option.value === selected}
              aria-disabled={option.disabled || undefined}
              aria-setsize={matches.length}
              aria-posinset={itemIndex + 1}
              data-active={itemIndex === active}
              className={styles.option}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (!option.disabled) onChoose(option.value);
              }}
            >
              {option.group &&
              matches[itemIndex - 1]?.group !== option.group ? (
                <span>
                  <span className="block text-xs font-medium text-muted-foreground">
                    {option.group}
                  </span>
                  {option.label}
                </span>
              ) : (
                option.label
              )}
              {option.value === selected && (
                <Check aria-hidden="true" className={styles.check} />
              )}
            </li>
          );
        })}
      </ul>
      {!matches.length && (
        <p role="status" className="px-3 py-4 text-sm">
          No matching options
        </p>
      )}
      {matches.length > 0 && (
        <div className={styles.pages}>
          <span role="status">
            {matches.length > pageSize &&
              `${number.format(start + 1)}–${number.format(end)} of `}
            {number.format(matches.length)}{" "}
            {matches.length === 1 ? "option" : "options"}
          </span>
          {matches.length > pageSize && (
            <span>
              <button
                type="button"
                aria-label="Previous options"
                disabled={start === 0}
                onClick={() => changePage(-1)}
              >
                <ChevronLeft aria-hidden="true" size={17} />
              </button>
              <button
                type="button"
                aria-label="Next options"
                disabled={end === matches.length}
                onClick={() => changePage(1)}
              >
                <ChevronRight aria-hidden="true" size={17} />
              </button>
            </span>
          )}
        </div>
      )}
    </>
  );
}
