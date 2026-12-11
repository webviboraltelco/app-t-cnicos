import { Outlet } from 'react-router'
import type { Usuario } from '../api/auth'
import { Encabezado } from '../componentes/Encabezado'
import './Plantilla.css'

export function Plantilla({ usuario }: { usuario: Usuario }) {
  return (
    <div className="plantilla">
      <Encabezado usuario={usuario} />
      <main className="plantilla__contenido">
        <Outlet />
      </main>
    </div>
  )
}