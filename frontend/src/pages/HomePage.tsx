import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

interface HealthResponse {
  status: string
  version: string
}

export function HomePage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<HealthResponse>('/health'),
  })

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Seus decks de Magic, num lugar só</h1>
      <p className="text-slate-600 dark:text-slate-400">
        Cadastre seus decks, lembre o que tem em cada um e, em breve, veja os decks da sua
        comunidade.
      </p>
      <p className="text-sm" role="status">
        {health.isPending && 'Verificando a API...'}
        {health.isError && 'API fora do ar. Suba o backend com dotnet run (veja o README).'}
        {health.isSuccess && `API no ar (versão ${health.data.version}).`}
      </p>
    </section>
  )
}
