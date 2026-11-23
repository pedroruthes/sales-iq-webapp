import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { useCurrentUser } from '@/hooks/useSession'
import { Filial } from '@/types'

/**
 * Hook centralizado para obter as filiais disponíveis para o usuário.
 * Usa React Query para deduplicar chamadas (Sidebar + páginas) e
 * evitar refetch a cada troca de rota.
 */
export function useFiliais() {
  const user = useCurrentUser()

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['filiais', user.perfil, user.id],
    enabled: user.ready,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    queryFn: async () => {
      const r = await axios.get('/api/filiais')
      return (r.data?.data ?? []) as Filial[]
    },
  })

  return {
    data,
    isLoading: !user.ready || (isLoading && data === undefined) || (isFetching && data === undefined),
  }
}
