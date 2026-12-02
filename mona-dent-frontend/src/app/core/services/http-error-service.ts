import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

interface ApiErrorResponse {
  errorType?: unknown;
  message?: unknown;
  detail?: unknown;
  errors?: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class HttpErrorService {

  message(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as ApiErrorResponse | null;
      if (body && typeof body === 'object') {
        if (typeof body.message === 'string' && body.message.trim()) return body.message;
        if (typeof body.detail === 'string' && body.detail.trim()) return body.detail;
        if (typeof body.errorType === 'string' && body.errorType.trim()) return body.errorType;
        if (Array.isArray(body.errors)) {
          const messages = body.errors.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0,
          );
          if (messages.length) return messages.join(', ');
        }
      }

      if (error.status === 0) {
        return 'Nu se poate realiza conexiunea cu serverul. Încearcă din nou.';
      }
      if (error.status === 409) {
        return 'Una dintre valorile introduse este deja utilizată.';
      }
    }

    return fallback;
  }
}
