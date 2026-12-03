import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ApiClient {
  private readonly apiUrl = '/api';

  private httpClient: HttpClient = inject(HttpClient);

  get<T>(endpoint: string, params?: Record<string, string>) {
    return this.httpClient.get<T>(`${this.apiUrl}/${endpoint}`, {
      params: params ? new HttpParams({ fromObject: params }) : undefined,
    });
  }

  post<TResponse, TRequest>(endpoint: string, data: TRequest): Observable<TResponse> {
    return this.httpClient.post<TResponse>(`${this.apiUrl}/${endpoint}`, data);
  }

  upload<TResponse>(endpoint: string, data: FormData): Observable<TResponse> {
    return this.httpClient.post<TResponse>(`${this.apiUrl}/${endpoint}`, data);
  }

  download(endpoint: string): Observable<Blob> {
    return this.httpClient.get(`${this.apiUrl}/${endpoint}`, {
      responseType: 'blob',
    });
  }

  put<TResponse, TRequest>(endpoint: string, data: TRequest): Observable<TResponse> {
    return this.httpClient.put<TResponse>(`${this.apiUrl}/${endpoint}`, data);
  }

  patch<TResponse, TRequest>(endpoint: string, data: TRequest): Observable<TResponse> {
    return this.httpClient.patch<TResponse>(`${this.apiUrl}/${endpoint}`, data);
  }

  delete(path: string): Observable<void> {
    return this.httpClient.delete<void>(`${this.apiUrl}/${path}`);
  }
}
