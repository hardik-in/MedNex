import { Component, OnInit, inject } from '@angular/core';
import { NgClass, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, Observable, expand, forkJoin, reduce } from 'rxjs';
import { DoctorService } from '../doctor.service';
import { Appointment } from '../../../shared/models/appointment.model';
import { Patient } from '../../../shared/models/patient.model';

// Doctor flow — backend uses string status values
const STATUS_MAP: Record<string, { label: string; css: string }> = {
  Pending:   { label: 'Pending',   css: 'status-pending'   },
  Confirmed: { label: 'Confirmed', css: 'status-confirmed' },
  Completed: { label: 'Completed', css: 'status-completed' },
  Cancelled: { label: 'Cancelled', css: 'status-cancelled' },
  NoShow:    { label: 'No Show',   css: 'status-noshow'    },
};

const GENDER_MAP: Record<string, string> = { Male: 'Male', Female: 'Female', Other: 'Other' };

import { ProfilePhotoComponent } from '../../../shared/profile-photo/profile-photo.component';
import { PdfButtonComponent } from '../../../shared/pdf-button/pdf-button.component';
@Component({
  selector: 'app-doctor-patient-detail',
  standalone: true,
  imports: [RouterLink, NgClass, DatePipe, ProfilePhotoComponent, PdfButtonComponent],
  templateUrl: './doctor-patient-detail.component.html',
  styleUrl: './doctor-patient-detail.component.css',
})
export class DoctorPatientDetailComponent implements OnInit {
  private route   = inject(ActivatedRoute);
  private router  = inject(Router);
  private service = inject(DoctorService);

  patient:      Patient | null = null;
  appointments: any[]          = [];
  loading       = true;
  error         = '';

  get p(): Patient { return this.patient!; }

  ngOnInit(): void {
    // Route param is publicId (Guid string) — never parse as Number
    const publicId = this.route.snapshot.paramMap.get('publicId') ?? '';

    forkJoin({
      patient: this.service.getPatientByPublicId(publicId),
      appointments: this.allMyAppointments(),
    }).subscribe({
      next: ({ patient, appointments }) => {
        this.patient      = patient;
        this.appointments = appointments
          .filter((a) => a.patientPublicId === publicId)
          .sort(
            (a, b) =>
              new Date(b.appointmentDate).getTime() -
              new Date(a.appointmentDate).getTime(),
          );
        this.loading = false;
      },
      error: () => {
        this.error   = 'Failed to load patient profile.';
        this.loading = false;
      },
    });
  }
  
  // The API caps a page at 50, so follow the pages to get the full history.
  private allMyAppointments(): Observable<Appointment[]> {
    const page = (n: number) => this.service.getMyAppointments(n, 50);
    return page(1).pipe(
      expand((r) => (r.page * r.pageSize < r.totalCount ? page(r.page + 1) : EMPTY)),
      reduce((all, r) => all.concat(r.items), [] as Appointment[]),
    );
  }

  goBack(): void {
    this.router.navigate(['/doctor/patients']);
  }

  getStatus(status: string): { label: string; css: string } {
    return STATUS_MAP[status] ?? { label: status ?? 'Unknown', css: '' };
  }

  getGender(gender: string | number): string {
    return GENDER_MAP[String(gender)] ?? '—';
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  }

  getAge(dob: string): string {
    if (!dob) return '—';
    const diff = Date.now() - new Date(dob).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25)) + ' yrs';
  }

  formatBloodGroup(val: string): string {
    const map: Record<string, string> = {
      APositive:  'A+',  ANegative:  'A−',
      BPositive:  'B+',  BNegative:  'B−',
      OPositive:  'O+',  ONegative:  'O−',
      ABPositive: 'AB+', ABNegative: 'AB−',
    };
    return map[val] ?? val ?? '—';
  }
}