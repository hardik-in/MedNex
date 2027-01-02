import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PatientService } from '../patient.service';
import { PatientVisit } from '../../../shared/models/visit.model';

@Component({
  selector: 'app-visit-details',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './visit-details.component.html',
  // Same look as the doctor's visit page, plus the read-only rows
  styleUrls: [
    '../../doctor/visit-notes/visit-notes.component.css',
    './visit-details.component.css',
  ],
})
export class VisitDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private service = inject(PatientService);

  visit: PatientVisit | null = null;
  rows: { label: string; value: string }[] = [];
  vitals: { label: string; value: string }[] = [];
  loading = true;
  error = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('appointmentPublicId') ?? '';
    this.service.getMyVisit(id).subscribe({
      next: (visit) => {
        this.visit = visit;
        this.fill(visit);
        this.loading = false;
      },
      error: () => {
        this.error = 'Could not load this visit.';
        this.loading = false;
      },
    });
  }

  private fill({ record: r }: PatientVisit): void {
    if (!r) return;
    const filled = (list: [string, string | undefined][]) =>
      list.filter(([, value]) => !!value).map(([label, value]) => ({ label, value: value! }));
    const unit = (v: number | null | undefined, u: string) => (v != null ? `${v} ${u}` : undefined);

    this.rows = filled([
      ['Diagnosis', r.diagnosis],
      ['Symptoms', r.symptoms],
      ['Treatment', r.treatment],
      ['Lab test results', r.labTestResults],
      ['Advice', r.recommendations],
    ]);
    this.vitals = filled([
      ['Blood pressure', r.bloodPressureSystolic != null && r.bloodPressureDiastolic != null
        ? `${r.bloodPressureSystolic}/${r.bloodPressureDiastolic} mmHg` : undefined],
      ['Heart rate', unit(r.heartRate, 'bpm')],
      ['Temperature', unit(r.temperature, '°F')],
      ['Weight', unit(r.weight, 'kg')],
      ['Height', unit(r.height, 'cm')],
    ]);
  }
}
