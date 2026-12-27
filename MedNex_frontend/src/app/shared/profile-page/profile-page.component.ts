import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ProfilePhotoComponent } from '../profile-photo/profile-photo.component';

export interface ProfileSection {
  title: string;
  fields: { label: string; value: string | null | undefined; wide?: boolean }[];
}

/** Header, photo card, details and save dialog shared by every role. */
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [ProfilePhotoComponent],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.css',
})
export class ProfilePageComponent {
  @Input({ required: true }) portal!: string;
  @Input() loading = false;
  @Input() name = '';
  @Input() subtitle = '';
  @Input() initials = '';
  @Input() tags: string[] = [];
  @Input() sections: ProfileSection[] = [];
  @Input() editing = false;
  @Input() saving = false;
  @Input() confirmOpen = false;
  /** Edit mode has nothing to submit, so show a single Done button. */
  @Input() photoOnly = false;

  @Output() edit = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();
  @Output() confirmed = new EventEmitter<void>();
  @Output() dismissed = new EventEmitter<void>();
}
