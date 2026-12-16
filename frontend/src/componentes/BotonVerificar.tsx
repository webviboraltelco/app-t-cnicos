// archivo: frontend/src/componentes/BotonVerificar.tsx
import { ErrorApi } from '../api/cliente'
import { useVerificarCaja } from '../consultas/useVerificarCaja'
import { useCuentaRegresiva } from '../hooks/useCuentaRegresiva'
import { usePermiso } from '../sesion/usePermiso'
import './BotonVerificar.css'

/** Igual que la regla del backend: una verificación por caja cada 60 s. */
const ESPERA_TRAS_VERIFICAR_S = 60

export function BotonVerificar({ idCaja }: { idCaja: number }) {
  // Los hooks SIEMPRE se llaman, en el mismo orden, antes de cualquier return
  const puede = usePermiso('VERIFICAR_CAJA')
  const verificacion = useVerificarCaja()
  const espera = useCuentaRegresiva()

  if (!puede) return null

  function verificar() {
    verificacion.mutate(idCaja, {
      onSuccess: () => espera.iniciar(ESPERA_TRAS_VERIFICAR_S),
      onError: (error) => {
        // 429: el servidor dice cuánto falta; lo respetamos
        if (error instanceof ErrorApi && error.estado === 429 && error.reintentarEnSegundos) {
          espera.iniciar(error.reintentarEnSegundos)
        }
      },
    })
  }

  const ocupado = verificacion.isPending
  const enEspera = espera.restantes > 0

  let mensaje: { texto: string; tipo: 'exito' | 'info' | 'error' } | null = null
  if (verificacion.isSuccess) {
    const r = verificacion.data
    if (r.estado === 'EN_PROCESO') mensaje = { texto: r.mensaje, tipo: 'info' }
    else if (r.resumen.total === 0) mensaje = { texto: 'Esta caja no tiene contratos para verificar.', tipo: 'info' }
    else {
      const { completos, total, conError } = r.resumen
      const errores = conError > 0 ? ` ${conError} con error (se conserva el último dato bueno).` : ''
      mensaje = { texto: `Verificados ${completos} de ${total} contratos.${errores}`, tipo: conError > 0 ? 'info' : 'exito' }
    }
  } else if (verificacion.isError) {
    const e = verificacion.error
    mensaje = { texto: e instanceof ErrorApi ? e.message : 'No se pudo verificar. Intenta de nuevo.', tipo: 'error' }
  }

    return (
    <>
      <button type="button" className="verificar__boton" onClick={verificar} disabled={ocupado || enEspera}>
        {ocupado ? 'Verificando…' : enEspera ? `Verificar de nuevo en ${espera.restantes} s` : 'Verificar ahora'}
      </button>
      {mensaje && (
        <p role="status" className={`verificar__mensaje verificar__mensaje--${mensaje.tipo}`}>
          {mensaje.texto}
        </p>
      )}
    </>
  )
}