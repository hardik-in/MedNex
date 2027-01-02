import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Subject, Subscription, filter } from 'rxjs';
import { environment } from '../../../environments/environment';

const MAX_SIDE = 512;                      // pixels, after shrinking
const MAX_SOURCE_BYTES = 10 * 1024 * 1024; // largest file we will try to open

/**
 * Shows a user's photo, or initials when there is none.
 * With editable=true it adds a pencil button and a "Remove photo" link.
 */
@Component({
  selector: 'app-profile-photo',
  standalone: true,
  templateUrl: './profile-photo.component.html',
  styleUrl: './profile-photo.component.css',
})
export class ProfilePhotoComponent implements OnChanges, OnDestroy {
  /** 'me', 'doctor/{publicId}' or 'patient/{publicId}' */
  @Input({ required: true }) path!: string;
  @Input() initials = '';
  @Input() size = 40;
  @Input() editable = false;
  /** Fires after a photo has been uploaded or removed on the server. */
  @Output() photoSaved = new EventEmitter<void>();

  // Tells other copies on screen (for example the sidebar) to reload.
  private static changed = new Subject<ProfilePhotoComponent>();

  private http = inject(HttpClient);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private sync: Subscription = ProfilePhotoComponent.changed
    .pipe(filter((other) => other !== this && other.path === this.path))
    .subscribe(() => this.load());

  imageUrl: string | null = null;
  busy = false;
  error = '';

  private get url(): string {
    return `${environment.apiBaseUrl}/api/photos/${this.path}`;
  }

  ngOnChanges(): void {
    if (this.isBrowser) this.load();
  }

  ngOnDestroy(): void {
    this.sync.unsubscribe();
    this.setImage(null);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // so the same file can be picked again
    if (!file) return;

    this.error = '';
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > MAX_SOURCE_BYTES) {
      this.error = 'Choose a JPG or PNG under 10 MB.';
      return;
    }

    this.busy = true;
    let photo: Blob;
    try {
      photo = await this.shrink(file);
    } catch {
      this.busy = false;
      this.error = 'That image could not be read.';
      return;
    }

    const form = new FormData();
    form.append('file', photo, 'photo.jpg');

    this.http.put(this.url, form).subscribe({
      next: () => {
        this.busy = false;
        this.setImage(photo);
        ProfilePhotoComponent.changed.next(this);
        this.photoSaved.emit();
      },
      error: (err) => {
        this.busy = false;
        this.error = err.error?.message || 'Upload failed. Please try again.';
      },
    });
  }

  remove(): void {
    if (!confirm('Remove this photo?')) return;

    this.busy = true;
    this.error = '';
    this.http.delete(this.url).subscribe({
      next: () => {
        this.busy = false;
        this.setImage(null);
        ProfilePhotoComponent.changed.next(this);
        this.photoSaved.emit();
      },
      error: () => {
        this.busy = false;
        this.error = 'Could not remove the photo.';
      },
    });
  }

  private load(): void {
    this.setImage(null);
    // The image needs the login token, so it is fetched here rather than by <img src>.
    this.http.get(this.url, { responseType: 'blob' }).subscribe({
      next: (blob) => this.setImage(blob),
      error: () => this.setImage(null), // 404 just means no photo yet
    });
  }

  private setImage(blob: Blob | null): void {
    if (this.imageUrl) URL.revokeObjectURL(this.imageUrl);
    this.imageUrl = blob ? URL.createObjectURL(blob) : null;
  }

  private async shrink(file: File): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; // JPG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/jpeg', 0.85),
    );
  }
}
