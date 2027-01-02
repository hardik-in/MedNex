import { Component, Input, forwardRef } from '@angular/core';
import {
  AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR,
  ValidationErrors, Validator,
} from '@angular/forms';

const COUNTRY_CODES = ['+91', '+1', '+44', '+61', '+971', '+65', '+60', '+81', '+49', '+33'];
/** The database column holds 15 characters, including the "+". */
const MAX_LENGTH = 15;

/**
 * Country code + number. The form value is one string, e.g. "+919876543210",
 * or '' when no number is typed. Validation is built in (error key: "phone").
 */
@Component({
  selector: 'app-phone-input',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => PhoneInputComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => PhoneInputComponent), multi: true },
  ],
  template: `
    <div class="row" [class.invalid]="invalid">
      <select aria-label="Country code" [disabled]="disabled" (change)="setCode($event)" (blur)="onTouched()">
        @for (c of codes; track c) {
          <option [value]="c" [selected]="c === code">{{ c || 'Other' }}</option>
        }
      </select>
      <input type="tel" inputmode="numeric" autocomplete="tel-national" [id]="inputId"
        [value]="number" [disabled]="disabled" [attr.maxlength]="maxDigits"
        [placeholder]="code === '+91' ? '9876543210' : 'Phone number'"
        [attr.aria-invalid]="invalid" (input)="setNumber($event)" (blur)="onTouched()" />
    </div>
  `,
  styles: `
    :host { display: block; }
    .row {
      display: flex; overflow: hidden; background: var(--bg);
      border: 1px solid var(--border); border-radius: var(--radius-sm);
    }
    .row:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    .row.invalid { border-color: var(--danger); }
    select, input {
      border: none; outline: none; color: var(--text-1);
      font: 14px "DM Sans", sans-serif;
    }
    select {
      width: 76px; padding: 0 8px; cursor: pointer; text-align: center;
      background: var(--surface-2); border-right: 1px solid var(--border);
    }
    input { flex: 1; min-width: 0; padding: 11px 14px; background: transparent; }
    input::placeholder { color: var(--text-3); }
  `,
})
export class PhoneInputComponent implements ControlValueAccessor, Validator {
  @Input() inputId = '';
  @Input() invalid = false;

  codes = COUNTRY_CODES;
  code = '+91';
  number = '';
  disabled = false;

  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  get maxDigits(): number {
    if (this.code === '+91') return 10;
    // "Other" keeps the "+" and country code inside the number box
    return this.code ? MAX_LENGTH - this.code.length : MAX_LENGTH;
  }

  writeValue(value: string | null): void {
    const full = (value ?? '').replace(/[\s()-]/g, '');
    const match = [...COUNTRY_CODES]
      .sort((a, b) => b.length - a.length)
      .find((c) => full.startsWith(c));

    this.codes = COUNTRY_CODES;
    if (match) {
      this.code = match;
      this.number = full.slice(match.length);
    } else if (full.startsWith('+')) {
      // A country code we don't list: keep the whole number editable
      this.codes = [...COUNTRY_CODES, ''];
      this.code = '';
      this.number = full;
    } else {
      this.code = '+91';
      this.number = full;
    }
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; }

  setCode(event: Event): void {
    this.code = (event.target as HTMLSelectElement).value;
    this.emit();
  }

  setNumber(event: Event): void {
    const input = event.target as HTMLInputElement;
    let cleaned = input.value.replace(/\D/g, '');
    if (!this.code && input.value.startsWith('+')) cleaned = '+' + cleaned;
    input.value = cleaned;
    this.number = cleaned;
    this.emit();
  }

  validate(_: AbstractControl): ValidationErrors | null {
    if (!this.number) return null; // "required" is the form's job
    if (this.code === '+91') {
      return /^[6-9]\d{9}$/.test(this.number)
        ? null
        : { phone: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.' };
    }
    const full = this.code + this.number;
    return /^\+(?!91)[1-9]\d{6,13}$/.test(full)
      ? null
      : { phone: 'Enter a valid phone number with its country code.' };
  }

  private emit(): void {
    this.onChange(this.number ? this.code + this.number : '');
  }
}
