import { Component, Input, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/toast/toast.service';

/** Downloads a PDF from the API. HttpClient is used so the login token is sent. */
@Component({
  selector: 'app-pdf-button',
  standalone: true,
  template: `
    <button type="button" [disabled]="busy()" (click)="download()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      {{ busy() ? 'Preparing…' : label }}
    </button>
  `,
  styles: `
    button {
      display: inline-flex; align-items: center; gap: 7px; padding: 9px 16px;
      background: transparent; border: 1px solid #4b9fe1; border-radius: 10px;
      color: #2f7bc8; font: 700 13px "Plus Jakarta Sans", sans-serif;
      cursor: pointer; white-space: nowrap; transition: background 0.2s;
    }
    button:hover:not(:disabled) { background: rgba(75, 159, 225, 0.1); }
    button:disabled { opacity: 0.6; cursor: default; }
    svg { width: 15px; height: 15px; }
    :host-context(body.dark) button { color: #7ea2ff; border-color: #4f7ef8; }
  `,
})
export class PdfButtonComponent {
  /** API path after /api/reports/ */
  @Input({ required: true }) path!: string;
  @Input() filename = 'MedNex-summary.pdf';
  @Input() label = 'Download PDF';

  private http = inject(HttpClient);
  private toast = inject(ToastService);
  busy = signal(false);

  download(): void {
    this.busy.set(true);
    this.http
      .get(`${environment.apiBaseUrl}/api/reports/${this.path}`, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = this.filename;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.busy.set(false);
        },
        error: () => {
          this.toast.error('Could not create the PDF.');
          this.busy.set(false);
        },
      });
  }
}
