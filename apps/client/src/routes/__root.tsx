import { createRootRoute, Outlet, ScrollRestoration } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { Toaster } from 'sonner'
import { CommentDraftHandover } from '@/features/feed'
import { LanguageProvider } from '@/i18n'
import { PermissionsProvider } from '@/lib/permissions'
import { PlanProvider } from '@/lib/plan-context'
import { ProfileProvider } from '@/lib/profile-context'
import { AppShell } from '@/components/shell'
import { NotFoundPage } from '@/components/page'

function RootLayout() {
  return (
    <LanguageProvider>
      <PermissionsProvider>
        <CommentDraftHandover />
        <PlanProvider>
          <ProfileProvider>
            <ScrollRestoration />
            <AppShell>
              <Outlet />
            </AppShell>
            <Toaster richColors position="bottom-right" />
            <TanStackRouterDevtools />
          </ProfileProvider>
        </PlanProvider>
      </PermissionsProvider>
    </LanguageProvider>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
})
