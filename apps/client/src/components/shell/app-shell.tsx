import { useEffect, useRef, useState, type ReactNode } from "react"
import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router"

import {
  AuthDialog,
  LogoutDialog,
  type AuthMode,
} from "@/components/organisms/auth/auth-dialog"
import { CreatePostDialog } from "@/components/page/create-post"
import { EditProfileDialog } from "@/components/page/profile"
import { signOut } from "@/lib/auth"
import { onAuthDialogRequest, takeAuthDialogRequest } from "@/lib/auth-dialog"
import { usePermissions } from "@/lib/permissions"
import { useProfileContext } from "@/lib/profile-context"

import { Header } from "./header"
import { BottomNav } from "./nav"

export type AppShellProps = {
  children: ReactNode
}

/**
 * App shell: sticky header, centered 1280px content column, and fixed
 * bottom navigation on mobile. Owns the auth dialogs so Login / Register
 * open as pop-ups without leaving the current page.
 */
export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate()
  const router = useRouter()
  const { clear, refresh, user } = usePermissions()
  const { getOwnerProfile, updateProfile } = useProfileContext()
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement | null>(null)
  const lastOwnerUserIdRef = useRef<string | null>(null)
  const ownerProfile = getOwnerProfile()
  const ownerHandle = ownerProfile?.handle

  useEffect(() => {
    if (!user?.id) {
      if (ownerHandle) {
        updateProfile(ownerHandle, { owner: false })
      }
      lastOwnerUserIdRef.current = null
      return
    }

    if (
      lastOwnerUserIdRef.current !== null &&
      lastOwnerUserIdRef.current !== user.id &&
      ownerHandle
    ) {
      updateProfile(ownerHandle, { owner: false })
    }

    const currentOwnerHandle =
      lastOwnerUserIdRef.current === user.id && ownerHandle
        ? ownerHandle
        : (user.handle ?? user.id)
    lastOwnerUserIdRef.current = user.id

    const nextAvatar = user.image ?? undefined
    if (
      ownerProfile?.handle === currentOwnerHandle &&
      ownerProfile.name === user.name &&
      ownerProfile.avatar === nextAvatar &&
      ownerProfile.owner === true
    ) {
      return
    }

    updateProfile(currentOwnerHandle, {
      name: user.name,
      avatar: nextAvatar,
      owner: true,
    })
  }, [
    ownerHandle,
    ownerProfile?.avatar,
    ownerProfile?.handle,
    ownerProfile?.name,
    ownerProfile?.owner,
    updateProfile,
    user?.handle,
    user?.id,
    user?.image,
    user?.name,
  ])

  // The mobile header is content-height and changes with Khmer wrapping, font
  // loading and zoom. Publish its measured height for the sticky tabs to use.
  useEffect(() => {
    const header = headerRef.current
    const shell = shellRef.current
    if (!header || !shell || typeof ResizeObserver === "undefined") return

    const publish = () =>
      shell.style.setProperty("--header-h", `${header.getBoundingClientRect().height}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  // Route guards and inline links ask for the dialog through this event, so
  // they never need to know the shell exists.
  useEffect(() => {
    const open = () => setAuthMode(takeAuthDialogRequest() ?? "login")
    const unsubscribe = onAuthDialogRequest(open)
    // Drain anything a route guard requested before this shell mounted.
    const pending = takeAuthDialogRequest()
    if (pending) setAuthMode(pending)
    return unsubscribe
  }, [])

  const signInReturnUrl = useRouterState({
    select: (state) => {
      if (state.location.pathname !== "/sign-in") return null
      const redirect = (state.location.search as { redirect?: unknown }).redirect
      return typeof redirect === "string" ? redirect : null
    },
  })

  const handleSignedIn = async () => {
    await refresh()
    if (router.state.location.pathname === "/sign-in") {
      const redirect = signInReturnUrl
      const returnUrl =
        redirect?.startsWith("/") && !redirect.startsWith("//") &&
        !redirect.includes("\\")
          ? redirect
          : "/"
      router.history.replace(returnUrl)
    }
  }

  // Both entry points share one gate, so a guest always gets the auth dialog
  // and never a flash of the composer.
  const handleCreatePost = () => {
    if (!user) {
      setAuthMode("login")
      return
    }
    setCreateOpen(true)
  }

  const handleSignOut = async () => {    setSigningOut(true)
    try {
      await signOut()
    } catch (error) {
      // The token is already gone and the user is dropped below either way.
      console.error("Sign-out request failed:", error)
    } finally {
      clear()
      setSigningOut(false)
      setLogoutOpen(false)
      await refresh()
      await navigate({ to: "/" })
    }
  }

  return (
    <div ref={shellRef} className="flex min-h-screen flex-col bg-background text-foreground">
      <Header
        onAuthAction={setAuthMode}
        onSignOut={() => setLogoutOpen(true)}
        onEditProfile={() => setEditProfileOpen(true)}
        onCreatePost={handleCreatePost}
        headerRef={headerRef}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 pt-6 pb-24 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:pt-8 lg:pb-10 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]">
        {children}
      </main>
      <BottomNav onCreatePost={handleCreatePost} />

      <AuthDialog
        open={authMode !== null}
        mode={authMode ?? "login"}
        onOpenChange={(open) => setAuthMode(open ? (authMode ?? "login") : null)}
        onSignedIn={handleSignedIn}
      />

      {user ? (
        <CreatePostDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          user={user}
        />
      ) : null}

      <LogoutDialog
        open={logoutOpen}
        pending={signingOut}
        onOpenChange={setLogoutOpen}
        onConfirm={handleSignOut}
      />

      {user && ownerProfile ? (
        <EditProfileDialog
          open={editProfileOpen}
          onOpenChange={setEditProfileOpen}
          profile={ownerProfile}
        />
      ) : null}
    </div>
  )
}
