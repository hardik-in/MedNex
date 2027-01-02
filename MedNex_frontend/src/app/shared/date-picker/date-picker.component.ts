import { Component, ElementRef, HostListener, Input, forwardRef, inject } from '@angular/core';
import {
  AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR,
  ValidationErrors, Validator,
} from '@angular/forms';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar date as yyyy-MM-dd (never goes through UTC, so no off-by-one days). */
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function makeDate(year: number, month: number, day: number): Date | null {
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/**
 * Date field: type DD/MM/YYYY, or pick from a calendar with month and year menus.
 * The form value is yyyy-MM-dd, or ''. Error keys: "dateFormat", "dateRange".
 */
@Component({
  selector: 'app-date-picker',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => DatePickerComponent), multi: true },
  ],
  template: `
    <div class="field" [class.invalid]="invalid">
      <input type="text" inputmode="numeric" autocomplete="off" placeholder="DD/MM/YYYY" maxlength="10"
        [id]="inputId" [value]="text" [disabled]="disabled" [attr.aria-invalid]="invalid"
        (input)="onType($event)" (blur)="onBlur()" />
      <button type="button" class="opener" aria-label="Open calendar" [attr.aria-expanded]="open"
        [disabled]="disabled" (click)="toggle()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>
    </div>

    @if (open) {
      <div class="popup" role="dialog" aria-label="Choose a date">
        <div class="head">
          <button type="button" class="nav" aria-label="Previous month" [disabled]="!canPrev" (click)="shift(-1)">‹</button>
          <select aria-label="Month" (change)="setMonth($event)">
            @for (m of months; track m; let i = $index) {
              <option [value]="i" [selected]="i === month">{{ m }}</option>
            }
          </select>
          <select aria-label="Year" (change)="setYear($event)">
            @for (y of years; track y) {
              <option [value]="y" [selected]="y === year">{{ y }}</option>
            }
          </select>
          <button type="button" class="nav" aria-label="Next month" [disabled]="!canNext" (click)="shift(1)">›</button>
        </div>
        <div class="grid">
          @for (w of weekdays; track w) { <span class="weekday">{{ w }}</span> }
          @for (blank of blanks; track $index) { <span></span> }
          @for (day of days; track day.iso) {
            <button type="button" class="day" [disabled]="day.off" [attr.aria-label]="day.label"
              [class.selected]="day.iso === value" [class.today]="day.iso === today"
              (click)="pick(day.iso)">{{ day.n }}</button>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    .field {
      display: flex; align-items: center; background: var(--bg);
      border: 1px solid var(--border); border-radius: var(--radius-sm);
    }
    .field:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    .field.invalid { border-color: var(--danger); }
    input {
      flex: 1; min-width: 0; padding: 11px 14px; border: none; outline: none;
      background: transparent; color: var(--text-1); font: 14px "DM Sans", sans-serif;
    }
    input::placeholder { color: var(--text-3); }
    button { cursor: pointer; font-family: "DM Sans", sans-serif; }
    button:disabled { cursor: default; opacity: 0.3; }
    .opener { display: flex; background: none; border: none; padding: 8px 12px; color: var(--accent); }
    .popup {
      position: absolute; z-index: 30; left: 0; top: calc(100% + 6px); width: 296px; padding: 12px;
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
      box-shadow: 0 12px 32px rgba(10, 20, 40, 0.18);
    }
    .head { display: flex; gap: 6px; margin-bottom: 10px; }
    select {
      flex: 1; padding: 6px 8px; cursor: pointer; background: var(--surface-2); color: var(--text-1);
      border: 1px solid var(--border); border-radius: 8px; font: 500 13px "DM Sans", sans-serif;
    }
    .nav {
      width: 32px; background: none; color: var(--text-2); font-size: 18px;
      border: 1px solid var(--border); border-radius: 8px;
    }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; }
    .weekday { padding: 4px 0; font-size: 11px; font-weight: 600; color: var(--text-2); }
    .day {
      height: 34px; background: none; border: 1px solid transparent; border-radius: 8px;
      color: var(--text-1); font-size: 13px;
    }
    .day:hover:not(:disabled) { background: var(--accent-soft); }
    .day.today { border-color: var(--accent); }
    .day.selected { background: var(--accent-dark); color: #fff; }
  `,
})
export class DatePickerComponent implements ControlValueAccessor, Validator {
  @Input() inputId = '';
  @Input() invalid = false;
  /** yyyy-MM-dd limits, inclusive. */
  @Input() min = '1900-01-01';
  @Input() max = '2100-12-31';

  private host = inject(ElementRef<HTMLElement>);

  readonly months = MONTHS;
  readonly weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  readonly today = toIsoDate(new Date());

  value = '';
  text = '';
  badText = false;
  disabled = false;
  open = false;
  month = 0;
  year = 2000;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  get years(): number[] {
    const first = Number(this.min.slice(0, 4));
    const last = Number(this.max.slice(0, 4));
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  }

  get blanks(): unknown[] {
    return Array((new Date(this.year, this.month, 1).getDay() + 6) % 7);
  }

  get days() {
    const count = new Date(this.year, this.month + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => {
      const iso = `${this.year}-${pad(this.month + 1)}-${pad(i + 1)}`;
      return { n: i + 1, iso, off: !this.inRange(iso), label: `${i + 1} ${MONTHS[this.month]} ${this.year}` };
    });
  }

  get canPrev(): boolean {
    return `${this.year}-${pad(this.month + 1)}` > this.min.slice(0, 7);
  }

  get canNext(): boolean {
    return `${this.year}-${pad(this.month + 1)}` < this.max.slice(0, 7);
  }

  writeValue(value: string | null): void {
    this.value = (value ?? '').slice(0, 10);
    this.badText = false;
    this.text = this.value ? this.value.split('-').reverse().join('/') : '';
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; }

  validate(_: AbstractControl): ValidationErrors | null {
    if (this.badText) return { dateFormat: true };
    return this.value && !this.inRange(this.value) ? { dateRange: true } : null;
  }

  onType(event: Event): void {
    this.text = (event.target as HTMLInputElement).value;
    const t = this.text.trim();
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(t);
    const date = m ? makeDate(+m[3], +m[2], +m[1]) : null;
    this.badText = !!t && !date;
    this.value = date ? toIsoDate(date) : '';
    this.onChange(this.value);
  }

  onBlur(): void {
    if (this.value) this.text = this.value.split('-').reverse().join('/');
    this.onTouched();
  }

  toggle(): void {
    if (this.open) {
      this.open = false;
      return;
    }
    // Start on the chosen date, otherwise on today clamped into the allowed range
    let start = this.value || this.today;
    if (start > this.max) start = this.max;
    if (start < this.min) start = this.min;
    this.year = Number(start.slice(0, 4));
    this.month = Number(start.slice(5, 7)) - 1;
    this.open = true;
  }

  shift(step: number): void {
    const d = new Date(this.year, this.month + step, 1);
    this.year = d.getFullYear();
    this.month = d.getMonth();
  }

  setMonth(event: Event): void {
    this.month = Number((event.target as HTMLSelectElement).value);
  }

  setYear(event: Event): void {
    this.year = Number((event.target as HTMLSelectElement).value);
  }

  pick(iso: string): void {
    this.writeValue(iso);
    this.onChange(iso);
    this.onTouched();
    this.open = false;
  }

  @HostListener('document:pointerdown', ['$event.target'])
  onOutside(target: Node): void {
    if (this.open && !this.host.nativeElement.contains(target)) {
      this.open = false;
      this.onTouched();
    }
  }

  @HostListener('focusout', ['$event.relatedTarget'])
  onFocusOut(next: Node | null): void {
    if (next && !this.host.nativeElement.contains(next)) this.open = false;
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    this.open = false;
  }

  private inRange(iso: string): boolean {
    return iso >= this.min && iso <= this.max;
  }
}
