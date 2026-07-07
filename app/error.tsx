"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Keep this in sync with LOCALE_COOKIE in lib/i18n.ts. We cannot import that
// module here because it depends on next/headers (server-only), and this is a
// client error boundary.
const LOCALE_COOKIE = "mas-palabras-locale";
type Locale = "en" | "es" | "ca";

// Client-side copy for the global error boundary. The server dictionary in
// lib/i18n.ts cannot be imported here because it pulls next/headers, so this
// small inline map mirrors just the 500-page strings.
const errorCopy: Record<
  Locale,
  {
    label: string;
    title: string;
    text: string;
    identifier: string;
    retry: string;
    backHome: string;
  }
> = {
  en: {
    label: "Error · 500",
    title: "Something went wrong",
    text: "An unexpected error occurred. You can try again or return home.",
    identifier: "Identifier",
    retry: "Retry",
    backHome: "Back home",
  },
  es: {
    label: "Error · 500",
    title: "Algo se torció",
    text: "Ha ocurrido un error inesperado. Puedes reintentarlo o volver al inicio.",
    identifier: "Identificador",
    retry: "Reintentar",
    backHome: "Volver al inicio",
  },
  ca: {
    label: "Error · 500",
    title: "Alguna cosa ha fallat",
    text: "S'ha produït un error inesperat. Pots tornar-ho a provar o tornar a l'inici.",
    identifier: "Identificador",
    retry: "Tornar-ho a provar",
    backHome: "Tornar a l'inici",
  },
};

function readLocale(): Locale {
  if (typeof document === "undefined") {
    return "en";
  }
  const match = new RegExp(`(?:^|;)\\s*${LOCALE_COOKIE}=([^;]+)`).exec(document.cookie);
  const value = match?.[1];
  return value === "es" || value === "ca" ? value : "en";
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<Locale>("en");

  useEffect(() => {
    setLocale(readLocale());
  }, []);

  useEffect(() => {
    console.error(error);
  }, [error]);

  const t = errorCopy[locale];

  return (
    <div className="mx-auto max-w-2xl py-12">
      <div className="page-card p-10 text-center md:p-14">
        <span className="eyebrow">{t.label}</span>
        <p className="mt-6 font-display text-6xl font-semibold leading-none text-neutral-900 md:text-7xl">
          {t.title}
        </p>
        <p className="mx-auto mt-6 max-w-md rounded-xl rounded-l-sm border-l-[3px] border-primary-500 bg-primary-50 px-4 py-3 text-left font-mono text-sm text-primary-800">
          {t.text}
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-xs uppercase tracking-wide text-neutral-400">
            {t.identifier}: {error.digest}
          </p>
        ) : null}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button className="primary-button" onClick={() => reset()} type="button">
            <i className="fa-solid fa-rotate-right" />
            <span>{t.retry}</span>
          </button>
          <Link className="outline-button" href="/">
            <i className="fa-solid fa-arrow-left" />
            <span>{t.backHome}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
