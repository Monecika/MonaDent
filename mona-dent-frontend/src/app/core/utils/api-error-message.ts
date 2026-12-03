import { HttpErrorResponse } from '@angular/common/http';

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const message = (error.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message.trim()) return message;
    if (error.status === 0) return 'Could not connect to the server. Try again.';
    return fallback;
  }

  return error instanceof Error && error.message ? error.message : fallback;
}
