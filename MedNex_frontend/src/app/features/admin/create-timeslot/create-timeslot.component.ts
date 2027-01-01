import { Component, OnInit, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminService } from '../admin.service';
import { ToastService } from '../../../core/toast/toast.service';
import { Doctor } from '../../../shared/models/doctor.model';
import { CreateTimeSlotPayload } from '../../../shared/models/time-slot.model';

import { AuthService } from '../../../core/auth/auth.service';
import { DatePickerComponent, toIsoDate } from '../../../shared/date-picker/date-picker.component';
import { TimePickerComponent } from '../../../shared/time-picker/time-picker.component';

@Component({
  selector: 'app-create-timeslot',
  standalone: true,
  imports: [ReactiveFormsModule, DatePickerComponent, TimePickerComponent],
  templateUrl: './create-timeslot.component.html',
  styleUrl: './create-timeslot.component.css',
})
export class CreateTimeslotComponent implements OnInit {
  private fb      = inject(FormBuilder);
  private service = inject(AdminService);
  readonly router = inject(Router);
  private toast   = inject(ToastService);

  private auth = inject(AuthService);

  doctors:   Doctor[] = [];
  myAdminId  = '';
  readonly today = toIsoDate(new Date());
  creating   = false;
  submitted  = false;

  form = this.fb.group({
    doctorId:        ['', Validators.required],  // publicId string
    date:            ['', Validators.required],
    startTime:       ['', Validators.required],
    endTime:         ['', Validators.required],
    durationMinutes: [30, [Validators.required, Validators.min(5), Validators.max(120)]],
  });

  get f() {
    return this.form.controls;
  }

  isMine(doctor: Doctor): boolean {
    return !!this.myAdminId && doctor.assignedAdminPublicId === this.myAdminId;
  }

  ngOnInit(): void {
    this.service.getMyAdminPublicId(this.auth.currentUser()?.email ?? '').subscribe({
      next: (id) => { this.myAdminId = id; },
    });

    // Changing the start time clears an end time that is no longer after it
    this.form.controls.startTime.valueChanges.subscribe((start) => {
      const end = this.form.controls.endTime.value;
      if (start && end && end <= start) this.form.controls.endTime.setValue('');
    });

    // Load up to 100 doctors for the selector
    this.service.getDoctors(1, 100).subscribe({
      next: (res) => { this.doctors = res.items; },
    });
  }

  calculateSlots(): number {
    const start = this.form.value.startTime;
    const end   = this.form.value.endTime;
    const dur   = Number(this.form.value.durationMinutes);
    if (!start || !end || !dur) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const total    = eh * 60 + em - (sh * 60 + sm);
    return total > 0 ? Math.floor(total / dur) : 0;
  }

  submit(): void {
    this.submitted = true;
    if (this.form.invalid) return;
    if (this.calculateSlots() === 0) {
      this.toast.warning('No slot fits in that time range. Pick a later end time.');
      return;
    }

    this.creating = true;
    const v = this.form.value;

    // FIX: backend now expects doctorPublicId, not doctorId — matches
    // CreateTimeSlotDto.DoctorPublicId on the API side.
    const payload: CreateTimeSlotPayload = {
      doctorPublicId:  v.doctorId!,
      date:            v.date!,
      startTime:       v.startTime! + ':00',
      endTime:         v.endTime!   + ':00',
      durationMinutes: Number(v.durationMinutes),
    };

    this.service.createTimeSlots(payload).subscribe({
      next: () => {
        this.creating  = false;
        this.submitted = false;
        this.toast.success('Time slots created successfully.');
        this.form.reset({ durationMinutes: 30 });
      },
      error: (err) => {
        this.creating = false;
        this.toast.error(
          err?.status === 403
            ? 'You can only create slots for doctors assigned to you.'
            : err?.error?.message || 'Failed to create time slots. Please try again.',
        );
      },
    });
  }
}