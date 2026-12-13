import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { KeyRound, Loader2, Mail, ShieldCheck, X } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { firebaseClient } from '@/services/firebaseClient';

const AuthSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, firebaseReady } = useAuth();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (tab === 'reset') {
      const emailCheck = z.string().email().safeParse(email);
      if (!emailCheck.success) {
        setError('Enter a valid email address.');
        return;
      }
      setSubmitting(true);
      try {
        await firebaseClient.resetPassword(email);
        setNotice('Password reset link sent to your email.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = AuthSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid credentials');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await firebaseClient.signInEmail(email, password);
      } else {
        await firebaseClient.registerEmail(email, password, displayName);
      }
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await firebaseClient.signInGoogle();
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={authModalOpen} onOpenChange={setAuthModalOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <Dialog.Content
          style={{ backgroundColor: 'var(--surface-card)' }}
          className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[94vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-2xl sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <Dialog.Title className="text-base font-semibold">
                HardwareIQ Cloud Account
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button
                aria-label="Close authentication modal"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-hoverSurface hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>

          {!firebaseReady ? (
            <div className="space-y-3 text-xs text-muted-foreground">
              <p>
                Firebase Web SDK environment variables are not configured in this build. You can
                use HardwareIQ AI fully in <strong>Local Guest Mode</strong> without cloud login.
              </p>
              <Button className="w-full" onClick={() => setAuthModalOpen(false)}>
                Continue in Guest Mode
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-xs">
                {(['login', 'register', 'reset'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTab(t);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`min-h-[40px] rounded-md py-1.5 font-medium capitalize transition-colors ${
                      tab === t
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t === 'reset' ? 'Reset' : t}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {tab === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Display Name</label>
                    <Input
                      placeholder="Alex Mercer"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium">Email</label>
                  <Input
                    type="email"
                    placeholder="engineer@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                {tab !== 'reset' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">Password</label>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                )}

                {error && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                    {notice}
                  </p>
                )}

                <Button type="submit" className="min-h-[44px] w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : tab === 'reset' ? (
                    <Mail className="h-4 w-4" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  {tab === 'login'
                    ? 'Sign In'
                    : tab === 'register'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                </Button>
              </form>

              {tab !== 'reset' && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-border" />
                    <span className="mx-3 text-[11px] uppercase text-muted-foreground">or</span>
                    <div className="flex-grow border-t border-border" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] w-full"
                    disabled={submitting}
                    onClick={handleGoogle}
                  >
                    Continue with Google
                  </Button>
                </>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
