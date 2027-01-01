import { Component, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminService } from '../admin.service';
import { ToastService } from '../../../core/toast/toast.service';
import {
  passwordComplexityValidator,
  passwordMatchValidator,
  minAgeValidator,
} from '../../../shared/validators/form.validators';

import { PhoneInputComponent } from '../../../shared/phone-input/phone-input.component';
import { SearchSelectComponent } from '../../../shared/search-select/search-select.component';
import { DatePickerComponent, toIsoDate } from '../../../shared/date-picker/date-picker.component';
import { SPECIALIZATIONS, QUALIFICATIONS } from '../../../shared/data/medical-options';

@Component({
  selector: 'app-create-doctor',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PhoneInputComponent, SearchSelectComponent, DatePickerComponent],
  templateUrl: './create-doctor.component.html',
  styleUrl: './create-doctor.component.css',
})
export class CreateDoctorComponent {
  private fb      = inject(FormBuilder);
  private service = inject(AdminService);
  private router  = inject(Router);
  private toast   = inject(ToastService);

  loading              = false;
  error                = '';
  submitted            = false;
  passwordVisible      = false;
  confirmPasswordVisible = false;

  readonly specializations = SPECIALIZATIONS;
  readonly qualificationOptions = QUALIFICATIONS;
  readonly today = toIsoDate(new Date());
  /** Doctors must be at least 25. */
  readonly latestDob = toIsoDate(new Date(new Date().getFullYear() - 25, new Date().getMonth(), new Date().getDate()));

  form = this.fb.nonNullable.group(
    {
      firstName:      ['', [Validators.required, Validators.maxLength(100)]],
      lastName:       ['', [Validators.required, Validators.maxLength(100)]],
      email:          ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      phoneNumber:    ['', Validators.required],
      licenseNumber:  ['', [Validators.required, Validators.maxLength(50)]],
      specialization: ['', [Validators.required, Validators.maxLength(100)]],
      qualifications: ['', [Validators.required, Validators.maxLength(200)]],
      bio:            ['', [Validators.required, Validators.maxLength(500)]],
      address:        ['', [Validators.required, Validators.maxLength(500)]],
      consultationFee:['', [Validators.required, Validators.min(0)]],
      // careerStartDate replaces yearsOfExperience — backend stores start date not years
      careerStartDate:['', Validators.required],
      dateOfBirth:    ['', minAgeValidator(25)],
      gender:         ['', Validators.required],
      password:       ['', [Validators.required, Validators.minLength(8), passwordComplexityValidator]],
      confirmPassword:['', Validators.required],
    },
    { validators: passwordMatchValidator },
  );

  get f() {
    return this.form.controls;
  }

  togglePassword(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  toggleConfirmPassword(): void {
    this.confirmPasswordVisible = !this.confirmPasswordVisible;
  }

  submit(): void {
    this.submitted = true;
    if (this.form.invalid) return;

    this.loading = true;
    this.error   = '';
    const raw = this.form.getRawValue();

    const payload = {
      firstName:       raw.firstName,
      lastName:        raw.lastName,
      email:           raw.email,
      password:        raw.password,
      phoneNumber:     raw.phoneNumber,
      licenseNumber:   raw.licenseNumber,
      specialization:  raw.specialization,
      qualifications:  raw.qualifications,
      bio:             raw.bio,
      address:         raw.address,
      consultationFee: Number(raw.consultationFee),
      careerStartDate: raw.careerStartDate,   // correct backend field name
      dateOfBirth:     raw.dateOfBirth || null,
      gender:          raw.gender !== '' ? Number(raw.gender) : null,
    };

    this.service.createDoctor(payload).subscribe({
      next: () => {
        this.loading = false;
        this.toast.success('Doctor created successfully!');
        this.router.navigate(['/admin/doctors']);
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Failed to create doctor.';
        this.toast.error(this.error);
      },
    });
  }
}