'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { login } from './actions';

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn w-full" disabled={pending}>{pending ? 'Checking…' : 'Enter'}</button>;
}

export default function AdminLogin() {
  const [state, action] = useFormState(login, { error: null });

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <form action={action} className="w-full max-w-sm space-y-3">
        <h1 className="mb-4 font-display text-3xl font-semibold">BLNK admin</h1>
        <input name="password" type="password" required autoFocus placeholder="Admin password" className="field" autoComplete="current-password" />
        {state.error && <p role="alert" className="text-sm text-signal">{state.error}</p>}
        <Submit />
      </form>
    </main>
  );
}
