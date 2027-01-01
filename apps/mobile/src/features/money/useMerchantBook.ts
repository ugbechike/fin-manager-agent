import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Platform} from 'react-native';
import {useAuth} from '../../auth/AuthProvider';
import {merchantStore,resolveMerchant,type Book} from './merchantBook';

export function useMerchantBook(){
  const user=useAuth().session?.user.id??'';
  const client=useQueryClient();
  const enabled=!!user&&Platform.OS!=='web';
  const store=merchantStore(user);
  const queryKey=['merchantBook',user];
  const query=useQuery({queryKey,queryFn:store.load,enabled,staleTime:Infinity});
  const book=query.data??{};
  return {
    book,enabled,loading:enabled&&query.isPending,error:query.isError,retry:query.refetch,
    display:(id?:string)=>resolveMerchant(book,id),
    async save(next:Book){
      if(!enabled)return;
      await store.save(next);
      client.setQueryData(queryKey,next);
    },
    async clear(){
      if(enabled)await store.clear();
      client.setQueryData(queryKey,{});
    },
  };
}
