"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, ArrowLeft, LockKeyhole } from "lucide-react";
export default function AccessForm() {
  const [step, setStep] = useState(1),
    [value, setValue] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/pangea-agents/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          step === 1
            ? { action: "identify", identifier: value }
            : { action: "verify", code: value },
        ),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(
          data.error || "Access could not be verified. Try again.",
        );
      if (step === 1) {
        setStep(2);
        setValue("");
      } else window.location.assign("/pangea-agents/workspace");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Connection failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="access-form" onSubmit={submit}>
      <div className="access-step">
        <LockKeyhole size={18} /> Public test access <span>{step} / 2</span>
      </div>
      <h1>{step === 1 ? "Your office awaits." : "One more step."}</h1>
      <p>
        {step === 1
          ? "Enter your test ID to get started."
          : "Enter your six-digit test code."}
      </p>
      <label htmlFor="access-value">
        {step === 1 ? "Test ID" : "Test code"}
      </label>
      <input
        key={step}
        autoFocus
        disabled={busy}
        id="access-value"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        type={step === 1 ? "text" : "password"}
        inputMode={step === 1 ? "text" : "numeric"}
        autoComplete={step === 1 ? "username" : "one-time-code"}
        maxLength={step === 1 ? 80 : 6}
        required
        placeholder={step === 1 ? "Your test ID" : "6-digit code"}
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="button dark" disabled={busy || !value.trim()}>
        {busy ? "Checking…" : step === 1 ? "Continue" : "Enter your office"}
        <ArrowUpRight size={18} />
      </button>
      {step === 2 && (
        <button
          className="text-button"
          type="button"
          disabled={busy}
          onClick={() => {
            setStep(1);
            setValue("");
            setError("");
          }}
        >
          <ArrowLeft size={15} /> Use another test ID
        </button>
      )}
      <p className="access-note">Demo only. No real accounts are connected.</p>
    </form>
  );
}
