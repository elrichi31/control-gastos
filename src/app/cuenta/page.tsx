"use client"

import { PageShell, PageHeader } from '@/components/ui/page-layout'
import { PageTitle } from '@/components/layout/PageTitle'
import { ProfileCard } from '@/components/cuenta/ProfileCard'
import { PasswordCard } from '@/components/cuenta/PasswordCard'
import { SessionSecurity } from '@/components/cuenta/SessionSecurity'
import { DeleteAccount } from '@/components/cuenta/DeleteAccount'

export default function AccountPage() {
  return (
    <PageShell>
      <PageTitle customTitle="Mi cuenta - BethaSpend" />
      <PageHeader title="Mi cuenta" description="Tu nombre, tu contraseña y tus sesiones." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ProfileCard />
          <PasswordCard />
        </div>
        <div className="space-y-4">
          <SessionSecurity />
          <DeleteAccount />
        </div>
      </div>
    </PageShell>
  )
}
