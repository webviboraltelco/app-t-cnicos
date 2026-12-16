// archivo: frontend/src/api/cliente.ts

/** Error con el código HTTP, para que cada pantalla decida qué mostrar. */
export class ErrorApi extends Error {
  readonly estado: number
  /** Segundos que pide esperar el servidor (encabezado Retry-After, en los 429). null si no lo mandó. */
  readonly reintentarEnSegundos: number | null

  constructor(estado: number, mensaje: string, reintentarEnSegundos: number | null = null) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.reintentarEnSegundos = reintentarEnSegundos
  }
}

function mensajeGenerico(estado: number): string {
  if (estado === 0) return 'No pudimos conectar con el servidor. Revisa tu conexión.'
  if (estado === 429) return 'Demasiados intentos. Espera unos minutos e intenta de nuevo.'
  if (estado >= 500) return 'El servidor tuvo un problema. Intenta de nuevo en un momento.'
  return 'Ocurrió un error inesperado.'
}

/** El backend responde los errores como { "error": "mensaje" }. */
function extraerMensaje(cuerpo: unknown, estado: number): string {
  // En errores 5xx nunca mostramos el texto del servidor: podría tener detalles internos
  if (estado < 500 && typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo) {
    const { error } = cuerpo as { error: unknown }
    if (typeof error === 'string' && error.length > 0) return error
  }
  return mensajeGenerico(estado)
}

/** Retry-After en segundos ("40"). Si viene en otro formato o no viene, null. */
function leerReintento(respuesta: Response): number | null {
  const valor = respuesta.headers.get('Retry-After')
  if (valor === null) return null
  const segundos = Number(valor)
  return Number.isFinite(segundos) && segundos >= 0 ? Math.ceil(segundos) : null
}

/**
 * Única puerta de salida del frontend hacia el backend.
 * La ruta va SIN el prefijo /api: pedirApi('/auth/yo')
 */
export async function pedirApi<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response
  try {
    respuesta = await fetch(`/api${ruta}`, {
      ...opciones,
      headers: {
        Accept: 'application/json',
        ...(opciones.body ? { 'Content-Type': 'application/json' } : {}),
        ...opciones.headers,
      },
    })
  } catch {
    // fetch solo lanza error si no hubo respuesta (sin red, servidor caído)
    throw new ErrorApi(0, mensajeGenerico(0))
  }

  if (respuesta.status === 204) return undefined as T

  const cuerpo: unknown = await respuesta.json().catch(() => null)

  if (!respuesta.ok) {
    throw new ErrorApi(respuesta.status, extraerMensaje(cuerpo, respuesta.status), leerReintento(respuesta))
  }

  return cuerpo as T
}