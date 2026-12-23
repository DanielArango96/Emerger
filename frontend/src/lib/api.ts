const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown
  readonly requestId: string | null

  constructor(
    status: number,
    message: string,
    extra: { code?: string; details?: unknown; requestId?: string | null } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = extra.code ?? 'http_error'
    this.details = extra.details ?? null
    this.requestId = extra.requestId ?? null
  }
}

export interface AuthHandlers {
  getAccessToken: () => string | null
  refresh: () => Promise<string | null>
  onSessionExpired: () => void
}

let authHandlers: AuthHandlers | null = null

export function configureAuth(handlers: AuthHandlers | null): void {
  authHandlers = handlers
}

export interface RequestOptions {
  /** Do not attach the access token and never try to renew the session. */
  skipAuth?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function send(
  path: string,
  init: RequestInit | undefined,
  token: string | null,
): Promise<Response> {
  const headers = new Headers(init?.headers)
  if (init?.body !== undefined && init.body !== null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' })
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    // The body is not JSON (for example an error page from a proxy).
  }
  const data = isRecord(body) ? body : {}
  return new ApiError(
    response.status,
    typeof data.message === 'string'
      ? data.message
      : `Request failed with status ${response.status}`,
    {
      code: typeof data.code === 'string' ? data.code : undefined,
      details: data.details,
      requestId: typeof data.request_id === 'string' ? data.request_id : null,
    },
  )
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await toApiError(response)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  options: RequestOptions = {},
): Promise<T> {
  const handlers = options.skipAuth ? null : authHandlers
  const response = await send(path, init, handlers?.getAccessToken() ?? null)

  if (response.status === 401 && handlers) {
    const token = await handlers.refresh()
    if (token) {
      return parse<T>(await send(path, init, token))
    }
    handlers.onSessionExpired()
  }
  return parse<T>(response)
}
