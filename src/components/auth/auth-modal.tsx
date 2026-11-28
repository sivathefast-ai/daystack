"use client";

import { Cloud, LogIn, Mail, ShieldCheck, UserPlus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Input, Modal, Tabs } from "@/components/ui";
import {
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signUpWithEmailPassword,
} from "@/lib/supabase/auth-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      if (mode === "signin") {
        const res = await signInWithEmailPassword(email, password);
        if (res.ok) {
          onClose();
        } else {
          setFeedback({
            tone: "error",
            text: res.error ?? "Sign in failed.",
          });
        }
      } else {
        const res = await signUpWithEmailPassword(email, password, displayName);
        if (res.ok) {
          if (res.needsConfirmation) {
            setFeedback({
              tone: "success",
              text: "Account created! Check your email inbox to confirm your address before signing in.",
            });
          } else {
            onClose();
          }
        } else {
          setFeedback({
            tone: "error",
            text: res.error ?? "Sign up failed.",
          });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    setFeedback(null);
    const res = await signInWithGoogleOAuth();
    if (!res.ok) {
      setFeedback({
        tone: "error",
        text: res.error ?? "Could not start Google sign-in.",
      });
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cloud Account & Multi-User Sync"
      description="Sign in with Supabase to isolate and sync your finances, routines, workouts, and metrics across devices."
      icon={<Cloud className="h-6 w-6 text-[var(--fg-brand-primary)]" aria-hidden="true" />}
      maxWidthClass="max-w-[var(--width-md)]"
    >
      {!configured ? (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="rounded-[var(--radius-lg)] border border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] p-[var(--spacing-xl)]">
            <p className="type-text-sm-semibold text-[var(--utility-warning-700)]">
              Supabase environment variables are not configured yet
            </p>
            <p className="mt-[var(--spacing-xs)] type-text-xs-regular text-[var(--utility-warning-700)]">
              The app is running safely in Local Guest mode. To enable multi-user cloud login and database sync:
            </p>
          </div>

          <ol className="flex list-decimal flex-col gap-[var(--spacing-md)] pl-[var(--spacing-xl)] type-text-xs-regular text-[var(--text-secondary)]">
            <li>
              Create a free project at <strong>supabase.com</strong>.
            </li>
            <li>
              Open <strong>SQL Editor</strong> in Supabase and run{" "}
              <code>supabase/schema.sql</code>.
            </li>
            <li>
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code>.env.local</code>{" "}
              (see <code>.env.example</code>) and restart <code>npm run dev</code>.
            </li>
          </ol>

          <div className="flex justify-end">
            <Button size="md" hierarchy="primary" onClick={onClose}>
              Continue in Local Mode
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <Tabs
            value={mode}
            onChange={(val) => {
              setMode(val);
              setFeedback(null);
            }}
            items={[
              {
                id: "signin",
                label: "Sign In",
                icon: <LogIn className="h-4 w-4" aria-hidden="true" />,
              },
              {
                id: "signup",
                label: "Create Account",
                icon: <UserPlus className="h-4 w-4" aria-hidden="true" />,
              },
            ]}
          />

          {feedback && (
            <div
              className={
                feedback.tone === "success"
                  ? "rounded-[var(--radius-md)] border border-[var(--utility-success-200)] bg-[var(--utility-success-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-xs-medium text-[var(--utility-success-700)]"
                  : "rounded-[var(--radius-md)] border border-[var(--utility-error-200)] bg-[var(--utility-error-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-xs-medium text-[var(--utility-error-700)]"
              }
            >
              {feedback.text}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-[var(--spacing-lg)]"
          >
            {mode === "signup" && (
              <Input
                label="Display Name"
                placeholder="e.g., Alex"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            )}
            <Input
              label="Email Address"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              iconLeading={<Mail className="h-4 w-4" aria-hidden="true" />}
            />
            <Input
              label="Password"
              type="password"
              required
              minLength={6}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button
              type="submit"
              size="lg"
              hierarchy="primary"
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : mode === "signin"
                ? "Sign In"
                : "Create Account"}
            </Button>
          </form>

          <div className="flex items-center gap-[var(--spacing-md)]">
            <div className="h-px flex-1 bg-[var(--border-secondary)]" />
            <span className="type-text-xs-medium text-[var(--text-quarterary)]">
              OR
            </span>
            <div className="h-px flex-1 bg-[var(--border-secondary)]" />
          </div>

          <Button
            size="md"
            hierarchy="secondary-gray"
            disabled={submitting}
            onClick={() => void handleGoogle()}
          >
            Continue with Google
          </Button>

          <div className="flex items-center gap-[var(--spacing-sm)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[var(--fg-brand-primary)]"
              aria-hidden="true"
            />
            <span className="type-text-xs-regular text-[var(--text-tertiary)]">
              Protected by Supabase Row-Level Security — each account&apos;s data is isolated.
            </span>
            <Badge size="sm" color="success">
              RLS
            </Badge>
          </div>
        </div>
      )}
    </Modal>
  );
}
