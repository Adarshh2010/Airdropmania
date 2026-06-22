"use client";

type GoogleAuthButtonProps = {
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.91h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.4Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.98-.9 6.63-2.43l-3.24-2.54c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.62A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.39 13.86A6 6 0 0 1 6.08 12c0-.65.11-1.28.31-1.86V7.52H3.04A10 10 0 0 0 2 12c0 1.61.38 3.13 1.04 4.48l3.35-2.62Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.01c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.96 5.52l3.35 2.62C7.18 7.77 9.39 6.01 12 6.01Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  loading = false,
  disabled = false,
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading}
      onClick={onClick}
      className="flex min-h-12 w-full touch-manipulation items-center justify-center gap-3 rounded-2xl border border-border/90 bg-white/90 px-4 text-sm font-semibold text-foreground shadow-sm transition-[background-color,border-color,box-shadow,transform,opacity] duration-200 ease-out hover:border-foreground/20 hover:bg-white hover:shadow-md active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.07] dark:hover:border-white/20 dark:hover:bg-white/[0.1]"
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-current/20 border-t-current"
        />
      ) : (
        <GoogleMark />
      )}
      <span>{loading ? "Connecting to Google..." : "Continue with Google"}</span>
    </button>
  );
}

export function AuthMethodDivider() {
  return (
    <div className="flex items-center gap-3 py-4" aria-hidden="true">
      <div className="h-px flex-1 bg-border" />
      <span className="text-[11px] font-medium text-muted-foreground">
        or continue with email
      </span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
