import { createContext, useContext, useState } from "react";

import type { AccessTokenPort } from "../auth/session";

export const AccountExportContext = createContext<AccessTokenPort | null>(null);

export function AccountPage() {
  const tokens = useContext(AccountExportContext);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setPending(true);
    setError("");
    try {
      const token = await tokens?.getAccessToken();
      if (!token) {
        setError("Sign in again before downloading your data.");
        return;
      }
      const response = await fetch("/api/identity/v1/account/export", {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/zip" },
        cache: "no-store",
        redirect: "error",
      });
      if (response.status === 413) {
        setError("Your archive exceeds the download size limit.");
        return;
      }
      if (!response.ok || response.headers.get("content-type") !== "application/zip")
        throw new Error("Export unavailable");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "careeros-account.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch {
      setError("We couldn't create your archive. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="profile-page">
      <header className="profile-heading">
        <h1>Account</h1>
      </header>
      <section aria-labelledby="account-export-heading">
        <h2 id="account-export-heading">Export your data</h2>
        <p>Download your profile, opportunities, resumes, applications and communications.</p>
        <button className="primary-button" disabled={pending} onClick={() => void download()}>
          {pending ? "Preparing archive…" : "Download account archive"}
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
