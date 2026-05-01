import { NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

export async function proxy(req) {
  const { pathname } = req.nextUrl
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const isLoggedIn = !!token
  const role = token?.role

  if (pathname === '/login' || pathname === '/register') {
    if (isLoggedIn) {
      if (role === 'CLINICIAN') return NextResponse.redirect(new URL('/clinician', req.url))
      return NextResponse.redirect(new URL('/patient', req.url))
    }
    return NextResponse.next()
  }

  if (pathname.startsWith('/patient')) {
    if (!isLoggedIn) return NextResponse.redirect(new URL('/login', req.url))
    if (role === 'CLINICIAN') return NextResponse.redirect(new URL('/clinician', req.url))
    return NextResponse.next()
  }

  if (pathname.startsWith('/clinician')) {
    if (!isLoggedIn) return NextResponse.redirect(new URL('/login', req.url))
    if (role !== 'CLINICIAN') return NextResponse.redirect(new URL('/patient', req.url))
    return NextResponse.next()
  }

  if (pathname === '/') {
    if (!isLoggedIn) return NextResponse.redirect(new URL('/login', req.url))
    if (role === 'CLINICIAN') return NextResponse.redirect(new URL('/clinician', req.url))
    return NextResponse.redirect(new URL('/patient', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/login', '/register', '/patient/:path*', '/clinician/:path*'],
}
