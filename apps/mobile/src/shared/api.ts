import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, useGetOverview, useGetProgress } from '@fin/api-client';
import { Dashboard, Conversation, Overview, Progress } from '@fin/api-contracts';
import { z } from 'zod/v3';
export function useDashboard(){
  return useQuery({queryKey:['dashboard'],queryFn:async()=>Dashboard.parse(await apiFetch({url:'/dashboard'}))});
}
export function useHistory(){
  return useQuery({queryKey:['conversations'],queryFn:async()=>Conversation.array().parse(await apiFetch({url:'/conversations'}))});
}
export function useOverview() {
  return useGetOverview({ query: { queryKey: ['overview'], select: data => Overview.parse(data) } });
}
export function useProgress() {
  return useGetProgress({ query: { queryKey: ['progress'], select: data => Progress.parse(data) } });
}
export function useAction() {
  const client = useQueryClient();
  return useMutation({ mutationFn: async ({ url, data, method = 'POST', response }: {
    url: string; data: unknown; method?: string; response?: z.ZodTypeAny;
  }) => {
    const result = await apiFetch({ url, method, data });
    return response ? response.parse(result) : result;
  }, onSuccess: async () => { await client.invalidateQueries(); } });
}
