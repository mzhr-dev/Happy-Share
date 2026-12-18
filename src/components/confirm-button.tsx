"use client";

/** A small form button that asks "are you sure?" before running a server action. */
export function ConfirmButton({
  action,
  message,
  children,
  className,
  label,
}: {
  action: () => Promise<unknown>;
  message: string;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <form
      action={async () => {
        const result = await action();
        if (result && typeof result === "object" && "error" in result && result.error) alert(String(result.error));
      }}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <button type="submit" className={className} aria-label={label} title={label}>
        {children}
      </button>
    </form>
  );
}
