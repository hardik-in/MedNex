import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminService } from '../admin.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ProfilePageComponent, ProfileSection } from '../../../shared/profile-page/profile-page.component';

interface AdminProfile {
  referenceId?: string;
  email: string;
  phoneNumber?: string;
  department?: string;
  employeeId?: string;
  createdAt?: string;
}

// There is no API for changing admin details yet, so edit mode only changes the photo.
@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [ProfilePageComponent],
  template: `
    <app-profile-page portal="Admin Portal" [loading]="loading" [name]="name" [initials]="initials"
      [subtitle]="user?.email ?? ''" [tags]="tags" [sections]="sections" [editing]="editing" [photoOnly]="true"
      (edit)="editing = true" (cancelled)="editing = false">
      <section class="note">Account details can't be changed here yet. You can change your photo.</section>
    </app-profile-page>
  `,
  styles: `
    .note {
      padding: 22px 24px;
      border: 1px dashed rgba(130, 145, 170, 0.45);
      border-radius: 16px;
      font-size: 14px;
      opacity: 0.8;
    }
  `,
})
export class AdminProfileComponent implements OnInit {
  private admins = inject(AdminService);
  user = inject(AuthService).currentUser();

  loading = true;
  editing = false;
  private profile: AdminProfile | null = null;

  get name(): string {
    return this.user ? `${this.user.firstName} ${this.user.lastName}` : '';
  }

  get initials(): string {
    return this.user ? this.user.firstName.charAt(0) + this.user.lastName.charAt(0) : '';
  }

  get tags(): string[] {
    return ['Admin', this.profile?.referenceId ?? ''].filter((t) => !!t);
  }

  get sections(): ProfileSection[] {
    const p = this.profile;
    return [
      { title: 'Account information', fields: [
        { label: 'Email', value: this.user?.email },
        { label: 'Phone', value: p?.phoneNumber },
        { label: 'Department', value: p?.department },
        { label: 'Employee ID', value: p?.employeeId },
        { label: 'Member since', value: p?.createdAt ? new DatePipe('en-US').transform(p.createdAt, 'dd MMM yyyy') : null },
      ] },
    ];
  }

  ngOnInit(): void {
    this.admins.getAdmins().subscribe({
      next: (list) => {
        const all = list as AdminProfile[];
        this.profile = all.find((a) => a.email === this.user?.email) ?? null;
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }
}
