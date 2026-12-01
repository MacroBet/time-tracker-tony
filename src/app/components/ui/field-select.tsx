"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import { ChevronDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
  SelectTrigger,
  SelectValue,
  selectTriggerClass,
} from "./select";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { FieldSelectSearch } from "./field-select-search";
import { cn } from "./utils";
import styles from "./select.module.css";

export type FieldSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
};
type FieldSelectProps = Pick<
  ComponentProps<"button">,
  | "id"
  | "className"
  | "title"
  | "disabled"
  | "form"
  | "name"
  | "aria-label"
  | "aria-labelledby"
  | "aria-describedby"
  | "aria-invalid"
> & {
  options: readonly FieldSelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  leadingIcon?: ReactNode;
  size?: "default" | "sm";
};

const searchableThreshold = 64;

function optionGroups(options: readonly FieldSelectOption[]) {
  const groups = new Map<string, FieldSelectOption[]>();
  for (const option of options) {
    const key = option.group ?? "";
    const items = groups.get(key);
    if (items) items.push(option);
    else groups.set(key, [option]);
  }
  return [...groups];
}

export function FieldSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  required,
  disabled,
  form,
  name,
  placeholder,
  leadingIcon,
  size = "default",
  className,
  ...props
}: FieldSelectProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const requested = value ?? uncontrolled;
  const selected =
    options.find((option) => option.value === requested) ??
    (placeholder ? undefined : options.find((option) => !option.disabled));
  const [open, setOpen] = useState(false);
  const [initialSearch, setInitialSearch] = useState("");
  const [validation, setValidation] = useState("");
  if (validation && (!required || disabled || selected?.value)) {
    setValidation("");
  }
  const trigger = useRef<HTMLButtonElement>(null);
  const proxy = useRef<HTMLSelectElement>(null);
  const notifiedValue = useRef<string | null>(null);
  const typing = useRef({ text: "", at: 0 });
  const errorId = useId();
  const popoverId = useId();
  const searchable = options.length > searchableThreshold;

  function choose(next: string) {
    if (trigger.current?.matches(":disabled") || selected?.value === next)
      return;
    notifiedValue.current = next;
    if (value === undefined) setUncontrolled(next);
    setValidation("");
    onValueChange?.(next);
  }
  useLayoutEffect(() => {
    if (notifiedValue.current === null) return;
    const changed = selected?.value === notifiedValue.current;
    notifiedValue.current = null;
    if (changed && proxy.current?.form) {
      // Form-level change handlers read the original value after the proxy has updated.
      proxy.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, [selected?.value]);
  useEffect(() => {
    const owner = proxy.current?.form;
    if (!owner) return;
    const reset = (event: Event) =>
      queueMicrotask(() => {
        if (event.defaultPrevented) return;
        setUncontrolled(defaultValue);
        setValidation("");
      });
    owner.addEventListener("reset", reset);
    return () => owner.removeEventListener("reset", reset);
  }, [defaultValue, form]);

  function typeahead(event: KeyboardEvent<HTMLElement>, from?: string) {
    const continuing =
      typing.current.text !== "" && event.timeStamp - typing.current.at < 800;
    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.key.length !== 1 ||
      (event.key === " " && !continuing) ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    const key = event.key.toLocaleLowerCase();
    const text = continuing ? typing.current.text + key : key;
    typing.current = { text, at: event.timeStamp };
    const term = [...text].every((letter) => letter === key) ? key : text;
    const start =
      options.findIndex((option) => option.value === from) +
      (term.length === 1 ? 1 : 0);
    for (let offset = 0; offset < options.length; offset++) {
      const option = options[(Math.max(0, start) + offset) % options.length];
      if (!option.disabled && option.label.toLocaleLowerCase().startsWith(term))
        return option;
    }
  }

  function toggle(next: boolean) {
    if (next && trigger.current?.matches(":disabled")) return;
    typing.current = { text: "", at: 0 };
    setOpen(next);
    if (!next) setInitialSearch("");
  }
  const triggerProps = {
    ...props,
    ref: trigger,
    disabled,
    form,
    title: props.title ?? selected?.label,
    "aria-required": required || undefined,
    "aria-invalid": validation ? (true as const) : props["aria-invalid"],
    "aria-describedby":
      [props["aria-describedby"], validation ? errorId : undefined]
        .filter(Boolean)
        .join(" ") || undefined,
  };
  const label = selected?.label ?? placeholder ?? "Select an option";
  return (
    <>
      {searchable ? (
        <Popover open={open} onOpenChange={toggle}>
          <PopoverTrigger asChild>
            <button
              {...triggerProps}
              type="button"
              role="combobox"
              data-slot="select-trigger"
              data-size={size}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={popoverId}
              className={cn(selectTriggerClass, className)}
              onKeyDown={(event) => {
                if (
                  event.ctrlKey ||
                  event.altKey ||
                  event.metaKey ||
                  event.nativeEvent.isComposing
                )
                  return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  toggle(true);
                } else if (event.key.length === 1 && event.key !== " ") {
                  event.preventDefault();
                  setInitialSearch(event.key);
                  toggle(true);
                }
              }}
            >
              {leadingIcon}
              <span data-slot="select-value">{label}</span>
              <ChevronDown
                aria-hidden="true"
                size={16}
                className={cn("shrink-0", styles.chevron)}
              />
            </button>
          </PopoverTrigger>
          {open && (
            <PopoverContent
              id={popoverId}
              aria-label={props["aria-label"] ?? "Choose an option"}
              align="start"
              collisionPadding={8}
              className={cn(styles.menu, styles.searchMenu)}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                document
                  .getElementById(popoverId)
                  ?.querySelector("input")
                  ?.focus({ preventScroll: true });
              }}
            >
              <FieldSelectSearch
                options={options}
                selected={selected?.value}
                initialSearch={initialSearch}
                onChoose={(next) => {
                  choose(next);
                  toggle(false);
                }}
              />
            </PopoverContent>
          )}
        </Popover>
      ) : (
        <span
          className="contents"
          onChange={(event) => event.stopPropagation()}
        >
          {/* Radix uses an empty string for clearing. Encode every option so all application values round-trip. */}
          <Select
            value={selected ? `v:${selected.value}` : ""}
            open={open}
            onOpenChange={toggle}
            disabled={disabled}
            onValueChange={(next) => {
              if (next.startsWith("v:")) choose(next.slice(2));
            }}
          >
            <SelectTrigger
              {...triggerProps}
              size={size}
              className={className}
              onKeyDown={(event) => {
                if (open) return;
                const match = typeahead(event, selected?.value);
                if (match) choose(match.value);
              }}
            >
              {leadingIcon}
              <SelectValue placeholder={placeholder ?? "Select an option"}>
                {label}
              </SelectValue>
            </SelectTrigger>
            {open && (
              <SelectContent
                onKeyDownCapture={(event) => {
                  // Commit typeahead focus synchronously so Enter or Escape can immediately unmount the menu.
                  const active =
                    event.currentTarget.ownerDocument.activeElement?.closest<HTMLElement>(
                      "[data-field-value]",
                    );
                  const match = typeahead(
                    event,
                    active?.dataset.fieldValue ?? selected?.value,
                  );
                  if (match) {
                    const nodes =
                      event.currentTarget.querySelectorAll<HTMLElement>(
                        "[data-field-value]",
                      );
                    Array.from(nodes)
                      .find((node) => node.dataset.fieldValue === match.value)
                      ?.focus();
                  }
                }}
              >
                {optionGroups(options).map(([group, items]) => (
                  <SelectGroup key={group}>
                    {group && <SelectLabel>{group}</SelectLabel>}
                    {items.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={`v:${option.value}`}
                        disabled={option.disabled}
                        textValue={option.label}
                        data-field-value={option.value}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
                {!options.length && (
                  <span className="block p-3 text-sm text-muted-foreground">
                    No options available
                  </span>
                )}
              </SelectContent>
            )}
          </Select>
        </span>
      )}
      {/* One native option preserves FormData, empty values, fieldsets and constraint validation without duplicating long lists. */}
      <select
        hidden
        aria-hidden="true"
        tabIndex={-1}
        ref={proxy}
        name={name}
        form={form}
        disabled={disabled}
        required={required}
        value={selected?.value ?? ""}
        onChange={() => {}}
        onInvalid={(event) => {
          event.preventDefault();
          setValidation(event.currentTarget.validationMessage);
          trigger.current?.focus();
        }}
      >
        {selected && (
          <option value={selected.value} disabled={selected.disabled}>
            {selected.label}
          </option>
        )}
      </select>
      {validation && (
        <span
          id={errorId}
          role="alert"
          className="mt-1 block text-sm text-destructive"
        >
          {validation}
        </span>
      )}
    </>
  );
}
