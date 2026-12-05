import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <Link to="/" className="text-blue-700 underline dark:text-blue-400">
        Voltar para o início
      </Link>
    </section>
  )
}
