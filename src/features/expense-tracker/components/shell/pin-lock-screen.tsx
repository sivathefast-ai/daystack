"use client";

import { Lock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Input } from "@/components/ui";
import { hashPinCode } from "../../utils/phase4";

interface PinLockScreenProps {
  profileName: string;
  expectedHash: string;
  onUnlock: () => void;
}

export function PinLockScreen({
  profileName,
  expectedHash,
  onUnlock,
}: PinLockScreenProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const hashed = await hashPinCode(pin.trim());
    if (hashed !== expectedHash) {
      setError("Incorrect PIN. Please try again.");
      return;
    }
    setPin("");
    setError(undefined);
    onUnlock();
  };

  return (
    <div className="mx-auto my-[var(--spacing-6xl)] flex w-full max-w-[var(--width-xs)] flex-col gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-4xl)] shadow-[var(--shadow-lg)]">
      <div className="flex flex-col items-center gap-[var(--spacing-md)] text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-brand-primary_alt)] text-[var(--fg-brand-primary)]">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
          {profileName} is Locked
        </h2>
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Enter your 4–6 digit PIN to unlock your offline finance workspace.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
        <Input
          label="PIN Code"
          type="password"
          inputMode="numeric"
          maxLength={6}
          placeholder="••••"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            if (error) setError(undefined);
          }}
          destructive={Boolean(error)}
          hint={error}
          autoFocus
        />
        <Button type="submit" size="lg" hierarchy="primary">
          Unlock Tracker
        </Button>
      </form>
    </div>
  );
}
