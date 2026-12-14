// archivo: frontend/src/main.tsx
import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import { clienteConsultas } from './api/consultas'
import './estilos/tokens.css'
import './index.css'
import App from './App'
import { SesionProvider } from './sesion/SesionProvider'
import './estilos/estados-puerto.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={clienteConsultas}>
      <BrowserRouter>
        <SesionProvider>
          <App />
        </SesionProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)