import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { I18nProvider, LanguageSelector, useI18n } from "./i18n";

function Example() {
  const { t, formatNumber } = useI18n();
  return (
    <>
      <h1>{t("Welcome to your career workspace.")}</h1>
      <p>{formatNumber(1234.5)}</p>
    </>
  );
}

function open() {
  return render(
    <I18nProvider>
      <LanguageSelector />
      <Example />
    </I18nProvider>,
  );
}

it("switches all consumers to French and persists the locale", () => {
  localStorage.setItem("careeros.locale", "en");
  open();

  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
    target: { value: "fr" },
  });

  expect(
    screen.getByRole("heading", {
      name: "Bienvenue dans votre espace carrière.",
    }),
  ).toBeTruthy();
  expect(screen.getByText(/234,5/)).toBeTruthy();
  expect(document.documentElement.lang).toBe("fr");
  expect(localStorage.getItem("careeros.locale")).toBe("fr");
});

it("restores a saved French preference", () => {
  localStorage.setItem("careeros.locale", "fr");
  open();

  expect(
    screen.getByRole<HTMLSelectElement>("combobox", { name: "Langue" }).value,
  ).toBe("fr");
  expect(
    screen.getByRole("heading", {
      name: "Bienvenue dans votre espace carrière.",
    }),
  ).toBeTruthy();
});
