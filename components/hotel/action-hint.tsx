import { useId, useState, type ReactNode } from "react";

export function ActionHint({
  hint,
  children,
}: {
  hint: string;
  children: (descriptionId: string) => ReactNode;
}) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return (
    <div
      className="action-hint"
      data-dismissed={dismissed || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") setDismissed(true);
      }}
      onMouseLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
    >
      {children(id)}
      <span id={id} className="action-hint-message" role="tooltip">{hint}</span>
    </div>
  );
}

export function BookingAction({
  label,
  secondary,
  unavailable,
  onClick,
  busy,
}: {
  label: string;
  secondary?: boolean;
  unavailable?: string;
  onClick: () => void;
  busy: boolean;
}) {
  if (unavailable) {
    return (
      <ActionHint hint={unavailable}>
        {(id) => (
          <button type="button" className="button inactive-action" aria-disabled="true" aria-describedby={id}>
            {label}
          </button>
        )}
      </ActionHint>
    );
  }
  return (
    <button type="button" className={`button${secondary ? " secondary" : ""}`} disabled={busy} onClick={onClick}>
      {label}
    </button>
  );
}
