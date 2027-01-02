import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DoctorService } from '../doctor.service';
import { ToastService } from '../../../core/toast/toast.service';
import { DatePickerComponent, toIsoDate } from '../../../shared/date-picker/date-picker.component';
import { Visit, VisitPrescription } from '../../../shared/models/visit.model';

const FREQUENCIES = [
  'Once a day', 'Twice a day', 'Three times a day', 'Four times a day',
  'At bedtime', 'Once a week', 'Only when needed',
];

@Component({
  selector: 'app-visit-notes',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, DatePickerComponent],
  templateUrl: './visit-notes.component.html',
  styleUrl: './visit-notes.component.css',
})
export class VisitNotesComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private service = inject(DoctorService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly frequencies = FREQUENCIES;
  readonly today = toIsoDate(new Date());

  visit: Visit | null = null;
  loading = true;
  error = '';
  savingRecord = false;
  addingRx = false;
  recordTried = false;
  rxTried = false;

  private id = '';

  record = this.fb.group({
    diagnosis: ['', [Validators.required, Validators.maxLength(500)]],
    symptoms: [''],
    treatment: [''],
    bloodPressureSystolic: [null as number | null, [Validators.min(50), Validators.max(300)]],
    bloodPressureDiastolic: [null as number | null, [Validators.min(30), Validators.max(200)]],
    heartRate: [null as number | null, [Validators.min(20), Validators.max(300)]],
    temperature: [null as number | null, [Validators.min(85), Validators.max(115)]],
    weight: [null as number | null, [Validators.min(0.5), Validators.max(400)]],
    height: [null as number | null, [Validators.min(30), Validators.max(250)]],
    labTestResults: [''],
    recommendations: [''],
    followUpDate: [''],
    doctorNotes: [''],
  });

  rx = this.fb.nonNullable.group({
    medicationName: ['', [Validators.required, Validators.maxLength(200)]],
    dosage: ['', [Validators.required, Validators.maxLength(100)]],
    frequency: ['', Validators.required],
    durationDays: [5, [Validators.required, Validators.min(1), Validators.max(365)]],
    instructions: [''],
  });

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('appointmentPublicId') ?? '';
    this.service.getVisit(this.id).subscribe({
      next: (visit) => {
        this.visit = visit;
        if (visit.record) this.record.patchValue(visit.record);
        if (!visit.canWrite) this.record.disable();
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load this visit.';
        this.loading = false;
      },
    });
  }

  goBack(): void {
    this.location.back();
  }

  invalid(name: keyof typeof this.record.controls): boolean {
    const c = this.record.controls[name];
    return c.invalid && (c.touched || this.recordTried);
  }

  rxInvalid(name: keyof typeof this.rx.controls): boolean {
    const c = this.rx.controls[name];
    return c.invalid && (c.touched || this.rxTried);
  }

  saveRecord(): void {
    this.recordTried = true;
    if (this.record.invalid) {
      this.toast.warning('Please fix the highlighted fields.');
      return;
    }
    const raw = this.record.getRawValue();
    this.savingRecord = true;
    this.service
      .saveVisitRecord(this.id, {
        ...raw,
        diagnosis: raw.diagnosis!.trim(),
        symptoms: raw.symptoms ?? '',
        treatment: raw.treatment ?? '',
        labTestResults: raw.labTestResults ?? '',
        recommendations: raw.recommendations ?? '',
        doctorNotes: raw.doctorNotes ?? '',
        followUpDate: raw.followUpDate || null,
      })
      .subscribe({
        next: (saved) => {
          this.visit!.record = saved;
          this.savingRecord = false;
          this.record.markAsPristine();
          this.toast.success('Visit notes saved.');
        },
        error: (err) => {
          this.savingRecord = false;
          this.toast.error(err?.error?.message || 'Could not save the notes.');
        },
      });
  }

  addPrescription(): void {
    this.rxTried = true;
    if (this.rx.invalid) return;
    this.addingRx = true;
    this.service.addPrescription(this.id, this.rx.getRawValue()).subscribe({
      next: (added) => {
        this.visit!.prescriptions.push(added);
        this.addingRx = false;
        this.rxTried = false;
        this.rx.reset();
        this.toast.success('Prescription added.');
      },
      error: (err) => {
        this.addingRx = false;
        this.toast.error(err?.error?.message || 'Could not add the prescription.');
      },
    });
  }

  stop(p: VisitPrescription): void {
    if (!confirm(`Stop ${p.medicationName}? It stays in the patient's history.`)) return;
    this.service.stopPrescription(this.id, p.publicId).subscribe({
      next: () => (p.isActive = false),
      error: () => this.toast.error('Could not stop the prescription.'),
    });
  }
}
