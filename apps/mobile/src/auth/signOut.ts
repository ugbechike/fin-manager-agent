type LocalAuth = { signOut(options: { scope: 'local' }): Promise<{ error: unknown }> };
export async function finishLocalSignOut(auth: LocalAuth, onConfirmed: () => void) {
  const result = await auth.signOut({ scope: 'local' });
  if (result.error) throw new Error('Local sign-out was not confirmed.');
  onConfirmed();
}
