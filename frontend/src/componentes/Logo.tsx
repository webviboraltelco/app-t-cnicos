// archivo: frontend/src/componentes/Logo.tsx
import logoUrl from '../assets/logo.png'
import './Logo.css'

type LogoProps = {
  alto?: number
}

export function Logo({ alto = 32 }: LogoProps) {
  return <img src={logoUrl} alt="Viboral Telecomunicaciones" height={alto} className="logo" />
}