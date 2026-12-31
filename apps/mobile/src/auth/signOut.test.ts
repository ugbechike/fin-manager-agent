import { describe, expect, it, vi } from 'vitest';
import { finishLocalSignOut } from './signOut';
describe('sign-out confirmation boundary', () => {
  it('confirms local sign-out before clearing the authenticated UI and cache', async () => {
    const confirmed = vi.fn();
    const signOut = vi.fn(async () => { expect(confirmed).not.toHaveBeenCalled(); return { error: null }; });
    await finishLocalSignOut({ signOut }, confirmed);
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(confirmed).toHaveBeenCalledOnce();
  });
  it('does not pretend the persisted session was removed when the provider returns an error', async () => {
    const confirmed = vi.fn();
    await expect(finishLocalSignOut({ signOut: async () => ({ error: new Error('Offline') }) }, confirmed)).rejects.toThrow();
    expect(confirmed).not.toHaveBeenCalled();
  });
  it('leaves the session visible when the provider throws', async () => {
    const confirmed = vi.fn();
    await expect(finishLocalSignOut({ signOut: async () => { throw new Error('Offline'); } }, confirmed)).rejects.toThrow();
    expect(confirmed).not.toHaveBeenCalled();
  });
});
