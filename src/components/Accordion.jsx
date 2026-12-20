import { useState } from "react";

export default function Accordion({ items, defaultOpen = 0 }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="accordion">
      {items
        .filter((i) => i.content)
        .map((item, idx) => (
          <div className="acc-item" key={item.title}>
            <button
              type="button"
              aria-expanded={open === idx}
              aria-controls={`acc-${idx}`}
              id={`acc-btn-${idx}`}
              onClick={() => setOpen(open === idx ? -1 : idx)}
            >
              {item.title}
            </button>
            {open === idx && (
              <div className="acc-panel" id={`acc-${idx}`} role="region" aria-labelledby={`acc-btn-${idx}`}>
                {item.content}
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
