'use client'
import { SessionProvider } from 'next-auth/react'
export default function PatientLayout({ children }) {
  return <SessionProvider>{children}</SessionProvider>
}
