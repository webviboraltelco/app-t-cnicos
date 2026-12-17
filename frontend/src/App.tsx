// archivo: frontend/src/App.tsx
import { Route, Routes } from 'react-router'
import { Login } from './paginas/Login'
import { PaginaMapa } from './paginas/PaginaMapa'
import { PaginaNoEncontrada } from './paginas/PaginaNoEncontrada'
import { Plantilla } from './paginas/Plantilla'
import { useSesion } from './sesion/useSesion'
import { RequierePermiso } from './componentes/RequierePermiso'
import { PaginaEstudio } from './paginas/PaginaEstudio'

export default function App() {
  const { sesion } = useSesion()

  if (sesion.estado === 'cargando') {
    return (
      <p role="status" style={{ textAlign: 'center', marginTop: 80 }}>
        Cargando…
      </p>
    )
  }

  // Sin sesión, cualquier URL muestra el login, pero la URL NO cambia:
  // al entrar, el técnico llega directo a la caja del enlace que le compartieron
  if (sesion.estado === 'anonimo') return <Login />

  return (
        <Routes>
      <Route element={<Plantilla usuario={sesion.usuario} />}>
        <Route index element={<PaginaMapa />} />
        <Route path="cajas/:id" element={<PaginaMapa />} />
        <Route
          path="estudio"
          element={
            <RequierePermiso permiso="VER_ESTUDIO">
              <PaginaEstudio />
            </RequierePermiso>
          }
        />
        <Route
          path="estudio/:contrato"
          element={
            <RequierePermiso permiso="VER_ESTUDIO">
              <PaginaEstudio />
            </RequierePermiso>
          }
        />
        <Route path="*" element={<PaginaNoEncontrada />} />
      </Route>
    </Routes>
  )
}