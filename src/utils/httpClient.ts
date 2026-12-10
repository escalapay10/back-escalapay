import { HttpClientError } from "../errors/HttpClientError.js"
import type { HttpGetOptions, HttpPostOptions, HttpRequestOptions } from "../types/httpClient.types.js"

const RETRY_DELAY_MS = 500

const RETRYABLE_HTTP_STATUSES = [408, 500, 502, 503, 504]

function isRetryable(error: unknown): boolean {
    if (!(error instanceof HttpClientError)) {
        return false
    }

    if (error.code === "NETWORK_ERROR" || error.code === "TIMEOUT") {
        return true
    }

    return (
        error.code === "HTTP_ERROR" &&
        RETRYABLE_HTTP_STATUSES.includes(error.status ?? 0)
    )
}

async function requestOnce(
    url: string,
    options: HttpRequestOptions = {}
): Promise<unknown> {
    const {
        timeoutMs = 4000,
        headers = {},
        method = "GET",
        body,
        signal: externalSignal
    } = options

    const controller = new AbortController()

    const requestSignal = externalSignal
        ? AbortSignal.any([controller.signal, externalSignal])
        : controller.signal

    const timeoutId = setTimeout(() => {
        controller.abort()
    }, timeoutMs)

    try {
        if (externalSignal?.aborted) {
            throw new HttpClientError(
                "La petición al servicio externo fue cancelada",
                "ABORTED"
            )
        }

        const response = await fetch(url, {
            method,
            headers: {
                Accept: "application/json",
                ...(method === "POST"
                    ? { "Content-Type": "application/json" }
                    : {}),
                ...headers
            },
            signal: requestSignal,
            ...(body !== undefined
                ? { body: JSON.stringify(body) }
                : {})
        })

        if (!response.ok) {
            throw new HttpClientError(
                `El servicio externo respondió con el estado HTTP ${response.status}`,
                "HTTP_ERROR",
                response.status
            )
        }

        try {
            const data: unknown = await response.json()
            return data
        } catch (error) {
            if (error instanceof SyntaxError) {
                throw new HttpClientError(
                    "El servicio externo devolvió un JSON inválido",
                    "INVALID_JSON"
                )
            }

            throw error
        }
    } catch (error) {
        if (externalSignal?.aborted) {
            throw new HttpClientError(
                "La petición al servicio externo fue cancelada",
                "ABORTED"
            )
        }

        if (controller.signal.aborted) {
            throw new HttpClientError(
                "La petición al servicio externo superó el tiempo de espera",
                "TIMEOUT"
            )
        }

        if (error instanceof HttpClientError) {
            throw error
        }

        throw new HttpClientError(
            "Falló la conexión o la lectura de la respuesta del servicio externo",
            "NETWORK_ERROR"
        )
    } finally {
        clearTimeout(timeoutId)
    }
}

export async function httpGet(
    url: string,
    options: HttpGetOptions = {}
): Promise<unknown> {
    try {
        return await requestOnce(url, options)
    } catch (error) {
        if (!isRetryable(error)) {
            throw error
        }

        await new Promise<void>((resolve) => {
            setTimeout(resolve, RETRY_DELAY_MS)
        })
    }

    return requestOnce(url, options)
}

export async function httpPost(
    url: string,
    body: Record<string, unknown>,
    options: HttpPostOptions = {}
): Promise<unknown> {
    return requestOnce(url, {
        ...options,
        method: "POST",
        body
    })
}
