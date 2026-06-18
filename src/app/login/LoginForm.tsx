"use client";

import { useActionState } from "react";
import { signIn, signUp } from "@/app/auth/actions";

export default function LoginForm() {
  const [signInError, signInAction, signInPending] = useActionState(
    signIn,
    null
  );
  const [signUpMessage, signUpAction, signUpPending] = useActionState(
    signUp,
    null
  );

  return (
    <div>
      <section>
        <h2>Sign In</h2>
        <form action={signInAction}>
          <div>
            <input
              name="email"
              type="email"
              placeholder="Email"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <input
              name="password"
              type="password"
              placeholder="Password"
              required
              minLength={6}
              autoComplete="current-password"
            />
          </div>
          <button type="submit" disabled={signInPending}>
            {signInPending ? "Signing in…" : "Sign In"}
          </button>
          {signInError && <p role="alert">{signInError}</p>}
        </form>
      </section>

      <hr />

      <section>
        <h2>Create Account</h2>
        <form action={signUpAction}>
          <div>
            <input
              name="email"
              type="email"
              placeholder="Email"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <input
              name="password"
              type="password"
              placeholder="Password (min 6 chars)"
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          <button type="submit" disabled={signUpPending}>
            {signUpPending ? "Creating account…" : "Sign Up"}
          </button>
          {signUpMessage && <p role="alert">{signUpMessage}</p>}
        </form>
      </section>
    </div>
  );
}
