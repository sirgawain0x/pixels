import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/proxy')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello &quot;/api/proxy&quot;!</div>
}
