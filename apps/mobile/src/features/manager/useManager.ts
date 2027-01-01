import { useState } from 'react';
import {usePreferences} from '../onboarding/Preferences';

import { Conversation, ConversationInput, isSafeConversation } from '@fin/api-contracts';
import { useAction,useHistory } from '../../shared/api';
import { ExpenseDraft, parseExpenseMessage } from './expenseDraft';
export function useManager() {
  const [message, setMessage] = useState('');
  const {ai:share}=usePreferences();
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);
  const action = useAction();
  const history=useHistory();
  async function send() {
    if(!message.trim()||action.isPending)return;
    setError('');
    try {
      const expense = parseExpenseMessage(message);
      if (expense) { setDraft(expense); return; }
      if (message.trim().startsWith('/expense')) { setError('Use /expense 12.50 groceries 2026-12-31, or write I spent 12.50 on groceries today.'); return; }
      if (!isSafeConversation(message)) { setError('Attach statements using the paperclip. Remove account or card numbers and personal identifiers before sending a message.'); return; }
      await action.mutateAsync({ url: '/manager', data: ConversationInput.parse({ message, shareWithModel: share }), response: Conversation });
      setMessage('');
    } catch { setError('No reply received. Retry or turn off AI in Settings.'); }
  }
  return { message, setMessage, share, error, history, busy: action.isPending, send, draft, cancelDraft: () => setDraft(null), finishDraft: () => { setDraft(null); setMessage(''); } };
}
