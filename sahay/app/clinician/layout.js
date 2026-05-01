'use client'
import { SessionProvider } from 'next-auth/react'
export default function ClinicianLayout({ children }) {
  return <SessionProvider>{children}</SessionProvider>
}
