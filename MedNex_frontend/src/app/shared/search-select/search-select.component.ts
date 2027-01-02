import { Component, ElementRef, HostListener, Input, ViewChild, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Searchable dropdown over a fixed list.
 * Single mode: the value is the chosen string.
 * Multiple mode: the value is a comma-separated string, e.g. "MBBS, MD Cardiology".
 * Values already saved that are not in the list are kept and stay selectable.
 */
@Component({
  selector: 'app-search-select',
  standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SearchSelectComponent), multi: true },
  ],
  template: `
    <div class="box" [class.invalid]="invalid" [class.open]="open" (click)="toggle()">
      <div class="values">
        @if (multiple) {
          @for (v of selected; track v) {
            <span class="chip">
              {{ v }}
              <button type="button" [attr.aria-label]="'Remove ' + v" (click)="remove(v, $event)">×</button>
            </span>
          }
        }
        <button type="button" #trigger class="trigger" [id]="inputId" [disabled]="disabled"
          [class.placeholder]="multiple || !selected.length"
          aria-haspopup="listbox" [attr.aria-expanded]="open">
          {{ triggerText }}
        </button>
      </div>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </div>

    @if (open) {
      <div class="panel">
        <input #search type="text" placeholder="Type to search…" aria-label="Search options"
          autocomplete="off" [value]="term" (input)="onSearch($event)" (keydown)="onKey($event)" />
        <ul role="listbox" [attr.aria-multiselectable]="multiple">
          @for (o of filtered; track o; let i = $index) {
            <li role="option" [attr.aria-selected]="isSelected(o)"
              [class.active]="i === active" [class.selected]="isSelected(o)"
              (mousedown)="$event.preventDefault()" (mouseenter)="active = i" (click)="choose(o)">
              <span>{{ o }}</span>
              @if (isSelected(o)) { <span aria-hidden="true">✓</span> }
            </li>
          } @empty {
            <li class="none">No matches</li>
          }
        </ul>
        @if (full) { <p class="note">Character limit reached. Remove one to add another.</p> }
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    .box {
      display: flex; align-items: center; gap: 8px; cursor: pointer;
      padding: 6px 12px 6px 8px; min-height: 42px; background: var(--bg);
      border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--text-3);
    }
    .box.open, .box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    .box.invalid { border-color: var(--danger); }
    .values { flex: 1; display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
    .trigger {
      flex: 1; min-width: 80px; text-align: left; background: none; border: none; outline: none;
      padding: 3px 6px; cursor: pointer; color: var(--text-1); font: 14px "DM Sans", sans-serif;
    }
    .trigger.placeholder { color: var(--text-3); }
    .chip {
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 6px 3px 10px;
      border-radius: 999px; background: var(--accent-soft); color: var(--accent);
      font: 500 13px "DM Sans", sans-serif;
    }
    .chip button {
      background: none; border: none; cursor: pointer; color: inherit;
      font-size: 16px; line-height: 1; padding: 0 2px;
    }
    .panel {
      position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 6px);
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm);
      box-shadow: 0 12px 32px rgba(10, 20, 40, 0.18); overflow: hidden;
    }
    input {
      width: 100%; padding: 11px 14px; border: none; border-bottom: 1px solid var(--border);
      outline: none; background: transparent; color: var(--text-1); font: 14px "DM Sans", sans-serif;
    }
    ul { list-style: none; max-height: 220px; overflow-y: auto; padding: 4px; }
    li {
      display: flex; justify-content: space-between; gap: 8px; padding: 9px 10px;
      border-radius: 6px; cursor: pointer; color: var(--text-1); font: 14px "DM Sans", sans-serif;
    }
    li.active { background: var(--accent-soft); }
    li.selected { color: var(--accent); font-weight: 500; }
    li.none { color: var(--text-3); cursor: default; }
    .note { padding: 8px 14px; font-size: 12px; color: var(--danger); }
  `,
})
export class SearchSelectComponent implements ControlValueAccessor {
  @Input() options: string[] = [];
  @Input() multiple = false;
  @Input() maxLength = 200;
  @Input() placeholder = 'Select…';
  @Input() inputId = '';
  @Input() invalid = false;

  @ViewChild('search') search?: ElementRef<HTMLInputElement>;
  @ViewChild('trigger') trigger!: ElementRef<HTMLButtonElement>;

  private host = inject(ElementRef<HTMLElement>);

  selected: string[] = [];
  private custom: string[] = [];
  open = false;
  disabled = false;
  full = false;
  term = '';
  active = 0;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  get triggerText(): string {
    if (!this.multiple) return this.selected[0] ?? this.placeholder;
    return this.selected.length ? 'Add more…' : this.placeholder;
  }

  get filtered(): string[] {
    const term = this.term.trim().toLowerCase();
    const all = [...this.options, ...this.custom.filter((c) => !this.options.includes(c))];
    return term ? all.filter((o) => o.toLowerCase().includes(term)) : all;
  }

  writeValue(value: string | null): void {
    const text = (value ?? '').trim();
    this.selected = !text
      ? []
      : this.multiple
        ? text.split(',').map((v) => v.trim()).filter(Boolean)
        : [text];
    this.custom = [...this.selected];
    this.full = false;
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; }

  isSelected(option: string): boolean {
    return this.selected.includes(option);
  }

  toggle(): void {
    if (this.disabled) return;
    if (this.open) return this.close(true);
    this.open = true;
    this.term = '';
    this.full = false;
    this.active = Math.max(0, this.multiple ? 0 : this.filtered.indexOf(this.selected[0]));
    setTimeout(() => {
      this.search?.nativeElement.focus();
      this.scrollToActive();
    });
  }

  close(refocus = false): void {
    if (!this.open) return;
    this.open = false;
    this.onTouched();
    if (refocus) this.trigger.nativeElement.focus();
  }

  onSearch(event: Event): void {
    this.term = (event.target as HTMLInputElement).value;
    this.active = 0;
  }

  onKey(event: KeyboardEvent): void {
    const count = this.filtered.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active = count ? (this.active + step + count) % count : 0;
      setTimeout(() => this.scrollToActive());
    } else if (event.key === 'Enter') {
      event.preventDefault(); // don't submit the form
      if (this.filtered[this.active]) this.choose(this.filtered[this.active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.close(true);
    }
  }

  choose(option: string): void {
    if (!this.multiple) {
      this.selected = [option];
      this.onChange(option);
      this.close(true);
      return;
    }
    if (this.isSelected(option)) return this.remove(option);
    const next = [...this.selected, option];
    this.full = next.join(', ').length > this.maxLength;
    if (this.full) return;
    this.selected = next;
    this.onChange(next.join(', '));
  }

  remove(option: string, event?: Event): void {
    event?.stopPropagation();
    this.selected = this.selected.filter((v) => v !== option);
    this.full = false;
    this.onChange(this.selected.join(', '));
    this.onTouched();
  }

  @HostListener('document:pointerdown', ['$event.target'])
  onOutside(target: Node): void {
    if (!this.host.nativeElement.contains(target)) this.close();
  }

  @HostListener('focusout', ['$event.relatedTarget'])
  onFocusOut(next: Node | null): void {
    if (next && !this.host.nativeElement.contains(next)) this.close();
  }

  private scrollToActive(): void {
    this.host.nativeElement.querySelector('li.active')?.scrollIntoView({ block: 'nearest' });
  }
}
