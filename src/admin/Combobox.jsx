import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Plus, Search, Check } from "lucide-react";
import { cleanText } from "../lib/sanitize";

export default function Combobox({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Buscar o escribir...",
  maxLength = 60,
  id,
}) {
  const autoId = useId();
  const inputId = id || autoId;
  const wrapRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const uniqueOptions = useMemo(() => {
    const map = new Map();
    options.forEach((raw) => {
      const clean = cleanText(raw, maxLength);
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    });
    return [...map.values()].sort((a, b) => a.localeCompare(b, "es"));
  }, [options, maxLength]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return uniqueOptions;
    return uniqueOptions.filter((o) => o.toLowerCase().includes(q));
  }, [uniqueOptions, query]);

  const trimmed = cleanText(query, maxLength);
  const exactMatch = uniqueOptions.some((o) => o.toLowerCase() === trimmed.toLowerCase());
  const canCreate = trimmed.length > 0 && !exactMatch;

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  const selectValue = (val) => {
    onChange(cleanText(val, maxLength));
    setOpen(false);
    setQuery("");
  };

  const totalItems = filtered.length + (canCreate ? 1 : 0);

  const onKeyDown = (e) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (totalItems ? (i + 1) % totalItems : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (totalItems ? (i - 1 + totalItems) % totalItems : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIdx < filtered.length) {
        selectValue(filtered[activeIdx]);
      } else if (canCreate) {
        selectValue(trimmed);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div className="field combobox" ref={wrapRef}>
      {label && <label htmlFor={inputId}>{label}</label>}
      <div className="combobox__control">
        <Search size={15} className="combobox__icon" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          className="input combobox__input"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          maxLength={maxLength}
          placeholder={value ? value : placeholder}
          value={open ? query : value}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="combobox__toggle"
          aria-label={`Desplegar ${label || "opciones"}`}
          tabIndex={-1}
          onClick={() => {
            setOpen((o) => !o);
            setQuery("");
          }}
        >
          <ChevronDown size={16} />
        </button>
      </div>

      {open && (
        <div className="combobox__menu" role="listbox">
          {filtered.map((opt, idx) => {
            const selected = opt.toLowerCase() === String(value || "").toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={selected}
                className={`combobox__opt ${idx === activeIdx ? "is-active" : ""} ${selected ? "is-selected" : ""}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => selectValue(opt)}
              >
                <span>{opt}</span>
                {selected && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
          {canCreate && (
            <button
              type="button"
              role="option"
              aria-selected={false}
              className={`combobox__opt combobox__opt--create ${activeIdx === filtered.length ? "is-active" : ""}`}
              onMouseEnter={() => setActiveIdx(filtered.length)}
              onClick={() => selectValue(trimmed)}
            >
              <Plus size={15} aria-hidden="true" />
              <span>Agregar &ldquo;{trimmed}&rdquo;</span>
            </button>
          )}
          {filtered.length === 0 && !canCreate && (
            <div className="combobox__empty">Escribe para buscar o agregar una nueva opción.</div>
          )}
        </div>
      )}
    </div>
  );
}
