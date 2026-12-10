import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './lib/supabase';

export function AssistantLogin() {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;

    const fields = new FormData(event.currentTarget);
    setFailure(null);
    setPending(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      });
      if (error) setFailure('Confira o e-mail e a senha da conta autorizada.');
    } catch {
      setFailure('Confira a conexão e tente entrar novamente.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel assistant-login" aria-labelledby="login-title">
      <h2 id="login-title">Acesso da assistente</h2>
      <form className="assistant-form" onSubmit={signIn}>
        <label htmlFor="operator-email">E-mail</label>
        <input id="operator-email" name="email" type="email" autoComplete="username" required disabled={pending} />
        <label htmlFor="operator-password">Senha</label>
        <input id="operator-password" name="password" type="password" autoComplete="current-password" required disabled={pending} />
        {failure && <p className="assistant-error" role="alert">{failure}</p>}
        <button className="test-button test-button-primary" type="submit" disabled={pending}>
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </section>
  );
}
