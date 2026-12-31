import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@fin/api-client';
import { Conversation, ConversationInput, isSafeConversation } from '@fin/api-contracts';
import { useAction } from '../../shared/api';
import { ExpenseDraft, parseExpenseMessage } from './expenseDraft';
export function useManager() {
  const [message, setMessage] = useState('');
  const [share, setShare] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);
  const action = useAction();
  const history = useQuery({ queryKey: ['conversations'], queryFn: async () =>
    Conversation.array().parse(await apiFetch({ url: '/conversations', method: 'GET' })) });
  async function send() {
    setError('');
    try {
      const expense = parseExpenseMessage(message);
      if (expense) { setDraft(expense); return; }
      if (message.trim().startsWith('/expense')) { setError('Use /expense 12.50 groceries 2026-12-31, or write I spent 12.50 on groceries today.'); return; }
      if (!isSafeConversation(message)) { setError('Use Money to import statements. Remove account or card numbers and personal identifiers before sending a message.'); return; }
      await action.mutateAsync({ url: '/manager', data: ConversationInput.parse({ message, shareWithModel: share }), response: Conversation });
      setMessage('');
    } catch { setError('Your manager could not respond. Please try again. No financial plan or memory was changed.'); }
  }
  return { message, setMessage, share, setShare, error, history, busy: action.isPending, send, draft, cancelDraft: () => setDraft(null), finishDraft: () => { setDraft(null); setMessage(''); } };
}
