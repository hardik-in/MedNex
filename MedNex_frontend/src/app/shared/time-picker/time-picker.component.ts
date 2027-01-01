import { Component, ElementRef, HostListener, Input, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const STEP_MINUTES = 15;

/** "14:30" -> "2:30 PM" */
export function formatTime(value: string): string {
  const [h, m] = value.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const ALL_TIMES = Array.from({ length: (24 * 60) / STEP_MINUTES }, (_, i) => {
  const minutes = i * STEP_MINUTES;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** Pick a time in 15-minute steps. The form value is "HH:mm" (24-hour), or ''. */
@Component({
  selector: 'app-time-picker',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TimePickerComponent), multi: true },
  ],
  template: `
    <button type="button" class="field" [id]="inputId" [class.invalid]="invalid" [class.empty]="!value"
      [disabled]="disabled" aria-haspopup="dialog" [attr.aria-expanded]="open" (click)="toggle()">
      <span>{{ label }}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
      </svg>
    </button>

    @if (open) {
      <div class="popup" role="dialog" aria-label="Choose a time">
        @for (group of groups; track group.name) {
          <p>{{ group.name }}</p>
          <div class="grid">
            @for (t of group.times; track t) {
              <button type="button" class="time" [class.selected]="t === value" [attr.data-time]="t"
                (click)="pick(t)">{{ format(t) }}</button>
            }
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    button { font-family: "DM Sans", sans-serif; cursor: pointer; }
    .field {
      display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 8px;
      padding: 11px 14px; background: var(--bg); color: var(--text-1); font-size: 14px; text-align: left;
      border: 1px solid var(--border); border-radius: var(--radius-sm); outline: none;
    }
    .field svg { color: var(--accent); }
    .field:focus-visible, .field[aria-expanded="true"] {
      border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft);
    }
    .field.empty span { color: var(--text-3); }
    .field.invalid { border-color: var(--danger); }
    .popup {
      position: absolute; z-index: 30; left: 0; top: calc(100% + 6px); width: 100%; min-width: 280px;
      max-height: 264px; overflow-y: auto; padding: 4px 12px 12px;
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
      box-shadow: 0 12px 32px rgba(10, 20, 40, 0.18);
    }
    p { margin: 10px 0 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; color: var(--text-2); }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .time {
      padding: 8px 0; background: var(--surface-2); color: var(--text-1); font-size: 12px;
      border: 1px solid var(--border); border-radius: 8px; white-space: nowrap;
    }
    .time:hover, .time:focus-visible { border-color: var(--accent); background: var(--accent-soft); }
    .time.selected { background: var(--accent-dark); border-color: var(--accent-dark); color: #fff; }
  `,
})
export class TimePickerComponent implements ControlValueAccessor {
  @Input() inputId = '';
  @Input() invalid = false;
  @Input() placeholder = 'Select time';
  /** When set, only times later than this are offered. */
  @Input() after: string | null | undefined = '';

  private host = inject(ElementRef<HTMLElement>);

  readonly format = formatTime;
  value = '';
  open = false;
  disabled = false;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  get label(): string {
    return this.value ? formatTime(this.value) : this.placeholder;
  }

  get groups() {
    const times = ALL_TIMES.filter((t) => !this.after || t > this.after);
    return [
      { name: 'Morning', times: times.filter((t) => t < '12:00') },
      { name: 'Afternoon', times: times.filter((t) => t >= '12:00' && t < '17:00') },
      { name: 'Evening and night', times: times.filter((t) => t >= '17:00') },
    ].filter((g) => g.times.length);
  }

  writeValue(value: string | null): void { this.value = value ?? ''; }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; }

  toggle(): void {
    if (this.open) return this.close();
    this.open = true;
    // Scroll to the chosen time, otherwise to the start of the working day
    setTimeout(() => {
      const popup: HTMLElement | null = this.host.nativeElement.querySelector('.popup');
      const target: HTMLElement | null =
        popup?.querySelector(`[data-time="${this.value || '08:00'}"]`) ?? null;
      if (popup && target) popup.scrollTop = target.offsetTop - 40;
    });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.onTouched();
  }

  pick(time: string): void {
    this.value = time;
    this.onChange(time);
    this.close();
  }

  @HostListener('document:pointerdown', ['$event.target'])
  onOutside(target: Node): void {
    if (!this.host.nativeElement.contains(target)) this.close();
  }

  @HostListener('focusout', ['$event.relatedTarget'])
  onFocusOut(next: Node | null): void {
    if (next && !this.host.nativeElement.contains(next)) this.close();
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    this.close();
  }
}
