export interface HttpGetOptions {
    timeoutMs?: number
    headers?: Record<string, string>
}

export interface HttpPostOptions extends HttpGetOptions {
    signal?: AbortSignal
}

export interface HttpRequestOptions extends HttpPostOptions {
    method?: "GET" | "POST"
    body?: Record<string, unknown>
}

export type HttpClientErrorCode =
    | "HTTP_ERROR"
    | "NETWORK_ERROR"
    | "TIMEOUT"
    | "INVALID_JSON"
    | "ABORTED"