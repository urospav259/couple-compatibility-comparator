import axios, { type AxiosInstance } from "axios";
import { ApiError } from "./ApiError";
import { normalizeApiError } from "./normalizeApiError";

export class Api {
  private readonly client: AxiosInstance;
  private csrf: () => string | undefined = () => undefined;
  private sessionChanged: () => void = () => {};
  constructor() {
    this.client = axios.create({
      baseURL: "/api/v1",
      timeout: 8000,
      withCredentials: true,
    });
  }
  configureSession(csrf: () => string | undefined, sessionChanged: () => void) {
    this.csrf = csrf;
    this.sessionChanged = sessionChanged;
  }
  get<T>(path: string, signal?: AbortSignal, userId?: string): Promise<T> {
    return this.request<T>("GET", path, undefined, signal, userId);
  }
  write<T>(
    method: "POST" | "PUT" | "DELETE",
    path: string,
    body?: unknown,
    userId?: string,
  ): Promise<T> {
    return this.request<T>(method, path, body, undefined, userId);
  }
  download(path: string, body: unknown, userId: string): Promise<Blob> {
    return this.request<Blob>("POST", path, body, undefined, userId, "blob");
  }
  private async request<T>(
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    body?: unknown,
    signal?: AbortSignal,
    userId?: string,
    responseType?: "blob",
  ): Promise<T> {
    try {
      const response = await this.client.request<T>({
        method,
        url: path,
        data: body,
        signal,
        responseType,
        headers: {
          ...(method !== "GET" ? { "X-CSRF-Token": this.csrf() } : {}),
          ...(userId ? { "X-Account-ID": userId } : {}),
        },
      });
      return response.data;
    } catch (error: unknown) {
      if (
        axios.isAxiosError<unknown>(error) &&
        error.response?.data instanceof Blob &&
        error.response.data.size <= 65536
      ) {
        try {
          const decoded: unknown = JSON.parse(await error.response.data.text());
          error.response.data = decoded;
        } catch {
          error.response.data = null;
        }
      }
      const normalized = normalizeApiError(error);
      if (
        normalized instanceof ApiError &&
        (["session_changed", "csrf_invalid"].includes(normalized.code) ||
          (normalized.status === 401 && path !== "/session/login"))
      )
        this.sessionChanged();
      throw normalized;
    }
  }
}
export const api = new Api();
