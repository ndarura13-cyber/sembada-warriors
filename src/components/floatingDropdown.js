import { escapeHtml, floatingInputClass, floatingLabelClass } from '../utils/dom.js';

/**
 * Render custom dropdown bergaya Flowbite dengan floating outlined label.
 * Menyertakan <select class="sr-only"> tersembunyi agar FormData dan event change tetap kompatibel.
 */
export function renderFloatingDropdown({
  id,
  name = '',
  label,
  options = [],
  value = '',
  required = false,
  disabled = false,
  selectAttrs = '',
  wrapperClass = '',
  triggerExtraClass = '',
  menuAlign = 'left',
}) {
  const normalizedOptions = options.length ? options : [{ value: '', label: '-' }];
  const selected =
    normalizedOptions.find((opt) => String(opt.value) === String(value)) || normalizedOptions[0];
  const selectedVal = selected?.value ?? '';
  const selectedLabel = selected?.label ?? '-';
  const safeId = escapeHtml(id);

  return `
    <div class="relative ${wrapperClass}" data-floating-dropdown="${safeId}">
      <select
        id="${safeId}"
        ${name ? `name="${escapeHtml(name)}"` : ''}
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        ${required ? 'required' : ''}
        ${disabled ? 'disabled' : ''}
        ${selectAttrs}
      >
        ${normalizedOptions
          .map(
            (opt) =>
              `<option value="${escapeHtml(opt.value)}" ${String(opt.value) === String(selectedVal) ? 'selected' : ''} ${opt.attrs || ''}>${escapeHtml(opt.label)}</option>`
          )
          .join('')}
      </select>

      <button
        type="button"
        data-dropdown-trigger="${safeId}"
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-labelledby="${safeId}-label ${safeId}-value"
        ${disabled ? 'disabled' : ''}
        class="${floatingInputClass(`flex items-center justify-between gap-2 text-left aria-expanded:border-[#1E4D2B] disabled:cursor-not-allowed disabled:opacity-60 ${triggerExtraClass}`)}"
      >
        <span id="${safeId}-value" data-dropdown-display="${safeId}" class="truncate">${escapeHtml(selectedLabel)}</span>
        <i class="fa-solid fa-chevron-down shrink-0 text-[11px] text-slate-500 transition-transform duration-150" data-dropdown-chevron aria-hidden="true"></i>
      </button>

      <label id="${safeId}-label" for="${safeId}" class="${floatingLabelClass({ alwaysFloat: true })}">${escapeHtml(label)}</label>

      <div
        data-dropdown-menu="${safeId}"
        role="listbox"
        aria-labelledby="${safeId}-label"
        class="hidden absolute top-full ${menuAlign === 'right' ? 'right-0' : 'left-0'} z-30 mt-1.5 w-full min-w-[11rem] divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-lg"
      >
        <ul class="scrollbar-thin max-h-60 space-y-0.5 overflow-y-auto p-1.5 text-sm text-slate-700">
          ${(() => {
            let lastGroup = null;
            return normalizedOptions
              .map((opt) => {
                const isSelected = String(opt.value) === String(selectedVal);
                const groupHeader =
                  opt.group && opt.group !== lastGroup
                    ? `<li class="border-t border-slate-200 px-3 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 first:border-t-0 first:pt-1">${escapeHtml(opt.group)}</li>`
                    : '';
                if (opt.group) lastGroup = opt.group;
                return `
                ${groupHeader}
                <li>
                  <button
                    type="button"
                    role="option"
                    aria-selected="${isSelected ? 'true' : 'false'}"
                    data-dropdown-option="${safeId}"
                    data-value="${escapeHtml(opt.value)}"
                    class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#EBF3ED] font-bold text-[#1E4D2B]'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }"
                  >
                    <span class="truncate">${escapeHtml(opt.label)}</span>
                    <i class="fa-solid fa-check text-[10px] text-[#1E4D2B] ${isSelected ? '' : 'invisible'}" aria-hidden="true"></i>
                  </button>
                </li>
              `;
              })
              .join('');
          })()}
        </ul>
      </div>
    </div>
  `;
}

/**
 * Pasang event listener interaksi dropdown custom Flowbite di dalam container.
 */
export function bindFloatingDropdowns(container) {
  if (!container) return;

  const closeAll = (exceptId = null) => {
    container.querySelectorAll('[data-dropdown-menu]').forEach((menu) => {
      if (menu.getAttribute('data-dropdown-menu') !== exceptId) {
        menu.classList.add('hidden');
      }
    });
    container.querySelectorAll('[data-dropdown-trigger]').forEach((trigger) => {
      const id = trigger.getAttribute('data-dropdown-trigger');
      if (id !== exceptId) {
        trigger.setAttribute('aria-expanded', 'false');
        trigger.querySelector('[data-dropdown-chevron]')?.classList.remove('rotate-180');
      }
    });
  };

  container.querySelectorAll('[data-dropdown-trigger]').forEach((trigger) => {
    // Guard per elemen: bind dipanggil navbar + view dalam satu render
    // dengan container sama — tanpa guard, satu klik toggles dua kali
    // (buka lalu tutup) dan dropdown tampak stuck.
    if (trigger.dataset.floatingDropdownBound) return;
    trigger.dataset.floatingDropdownBound = 'true';
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = trigger.getAttribute('data-dropdown-trigger');
      const menu = container.querySelector(`[data-dropdown-menu="${id}"]`);
      if (!menu) return;
      const willOpen = menu.classList.contains('hidden');
      closeAll(willOpen ? id : null);
      if (willOpen) {
        menu.classList.remove('hidden');
        trigger.setAttribute('aria-expanded', 'true');
        trigger.querySelector('[data-dropdown-chevron]')?.classList.add('rotate-180');
      }
    });
  });

  container.querySelectorAll('[data-dropdown-option]').forEach((optionBtn) => {
    if (optionBtn.dataset.floatingDropdownBound) return;
    optionBtn.dataset.floatingDropdownBound = 'true';
    optionBtn.addEventListener('click', () => {
      const id = optionBtn.getAttribute('data-dropdown-option');
      const value = optionBtn.getAttribute('data-value') ?? '';
      const labelText = optionBtn.querySelector('span')?.textContent ?? '';
      const select = container.querySelector(`#${CSS.escape(id)}`);
      const display = container.querySelector(`[data-dropdown-display="${id}"]`);

      if (display) display.textContent = labelText;

      container.querySelectorAll(`[data-dropdown-option="${id}"]`).forEach((btn) => {
        const active = btn === optionBtn;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.classList.toggle('bg-[#EBF3ED]', active);
        btn.classList.toggle('font-bold', active);
        btn.classList.toggle('text-[#1E4D2B]', active);
        btn.classList.toggle('text-slate-700', !active);
        btn.classList.toggle('hover:bg-slate-100', !active);
        btn.classList.toggle('hover:text-slate-900', !active);
        btn.querySelector('i')?.classList.toggle('invisible', !active);
      });

      closeAll();

      if (select && select.value !== value) {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  });

  if (!container.dataset.floatingDropdownOutsideBound) {
    container.dataset.floatingDropdownOutsideBound = 'true';
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-floating-dropdown]')) {
        closeAll();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAll();
    });
  }
}
