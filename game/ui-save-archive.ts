import { ARCHIVE_NAME_LIMIT, type ArchiveSummary } from './save-archive';
import { setSign, sign, type Sign } from './ui-art';
import { menuHeading } from './ui-menu-print';

/** Presentation models only. Reading, validating and writing saves belongs to the caller. */
export interface SaveArchiveEntry {
  id: string;
  kind: 'manual' | 'safety' | 'continue' | 'recovery';
  name: string;
  status: 'empty' | 'ready' | 'corrupt';
  token: string | null;
  summary?: ArchiveSummary;
  error?: string;
  canLoad?: boolean;
  canExport?: boolean;
  canWrite?: boolean;
  canRename?: boolean;
  canDelete?: boolean;
  note?: string;
}

export interface SaveArchiveViewModel {
  entries: readonly SaveArchiveEntry[];
  current: ArchiveSummary | null;
  currentToken: string | null;
  selectionToken: string | null;
  canSave: boolean;
  saveReason?: string;
  importPreview?: { fileName: string; name: string; summary: ArchiveSummary } | null;
  storageError?: string | null;
  context?: 'title' | 'pause' | 'standalone';
}

export type SaveArchiveEvent =
  | { type: 'close' }
  | { type: 'refresh' }
  | { type: 'cancel-import' }
  | { type: 'save'; slotId: string; name: string; expectedToken: string | null; expectedSourceToken: string; expectedSelection: string | null }
  | { type: 'import'; slotId: string; name: string; expectedToken: string | null }
  | { type: 'load'; entryId: string; expectedToken: string | null; expectedSelection: string | null }
  | { type: 'export'; entryId: string; expectedToken: string | null }
  | { type: 'delete'; entryId: string; expectedToken: string | null }
  | { type: 'rename'; entryId: string; name: string; expectedToken: string | null }
  | { type: 'import-file'; file: File };

type NoticeTone = 'success' | 'error' | 'info';
type ImportPreview = NonNullable<SaveArchiveViewModel['importPreview']>;
/** Every dialog keeps the record exactly as it was shown, so a stale confirmation cannot act on newer data. */
type Sheet =
  | { kind: 'overwrite'; entry: SaveArchiveEntry; name: string; sourceToken: string; selectionToken: string | null }
  | { kind: 'load'; entry: SaveArchiveEntry; selectionToken: string | null }
  | { kind: 'more'; entry: SaveArchiveEntry }
  | { kind: 'rename'; entry: SaveArchiveEntry }
  | { kind: 'delete'; entry: SaveArchiveEntry }
  | { kind: 'import'; preview: ImportPreview };

const escape = (value: string): string => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);
const text = (element: HTMLElement, value: string): void => { if (element.textContent !== value) element.textContent = value; };
const money = (value: number): string => '$' + Math.round(value).toLocaleString('en-US');
const playTime = (seconds: number): string => {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};
const savedDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return !timestamp || !Number.isFinite(date.getTime()) ? ''
    : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
/** Names are single-line text: control, line-separator and direction-override characters become spaces. */
const cleanName = (value: string): string => [...value
  .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim()]
  .slice(0, ARCHIVE_NAME_LIMIT).join('').trim();
const autoName = (summary: ArchiveSummary): string => cleanName(`${summary.title} · ${summary.location}`) || 'Saved game';
const slotNumber = (entry: SaveArchiveEntry): string => entry.kind === 'manual' ? entry.id.replace(/^slot-/, '') : '';
const titleOf = (entry: SaveArchiveEntry): string => entry.status === 'empty' ? 'Empty slot'
  : entry.status === 'corrupt' ? 'Unreadable save' : entry.kind === 'continue' && entry.summary ? entry.summary.title : entry.name;
const placeOf = (entry: SaveArchiveEntry): string => entry.kind === 'manual' ? 'Slot ' + slotNumber(entry) : titleOf(entry);
const copyOf = (entry: SaveArchiveEntry): SaveArchiveEntry => ({ ...entry,
  summary: entry.summary ? { ...entry.summary, completedEndings: [...entry.summary.completedEndings] } : undefined });

const actionSigns = {
  load: 'save-open', save: 'save-disk', more: 'save-options', delete: 'save-delete', rename: 'save-rename',
  import: 'save-import', export: 'save-export', overwrite: 'save-replace',
} as const satisfies Record<string, Sign>;

const recordTime = (timestamp: number): string => {
  const label = savedDate(timestamp);
  return label ? `<time class="save-row-time" datetime="${new Date(timestamp).toISOString()}">${sign('time')}${escape(label)}</time>` : '';
};

const noticeLine = (id: string, style: string) => `<p id="${id}" class="${style}" role="status" aria-live="polite" aria-atomic="true" hidden><span data-notice-sign aria-hidden="true"></span><span data-notice-copy></span></p>`;
function writeNotice(node: HTMLElement, value: string, tone: NoticeTone): void {
  node.dataset.tone = tone;
  text(node.querySelector<HTMLElement>('[data-notice-copy]')!, value);
  if (value) setSign(node.querySelector<HTMLElement>('[data-notice-sign]')!, tone === 'error' ? 'alert' : tone === 'success' ? 'inspection' : 'save-index');
}

const heading = menuHeading('saved-games', 'save-archive-title', 'Save / Load', 'Vesper Bay / Saved games', 'Close saved games')
  .replace('data-action="close"', 'data-archive-action="close"');
export const saveArchivePanel = `<section id="save-archive-screen" class="modal save-archive-panel" role="dialog" aria-modal="true" aria-labelledby="save-archive-title" hidden>
  <div id="archive-content" class="archive-content">${heading}
    ${noticeLine('archive-status', 'archive-status')}
    <div id="archive-list" class="archive-list" role="region" aria-label="Save slots and backups" data-scroll-panel tabindex="-1"></div>
    <footer class="archive-footer"><button type="button" class="archive-button" data-archive-action="choose-import">${sign('save-import')}<span>Import save file</span></button><p>Saves are kept in this browser. Use Export to keep a copy anywhere else.</p></footer>
  </div>
  ${noticeLine('archive-notice', 'archive-toast')}
  <div id="archive-sheet-layer" class="archive-sheet-layer" hidden><section id="archive-sheet" class="archive-sheet" role="alertdialog" aria-modal="true" aria-labelledby="archive-sheet-title"><div id="archive-sheet-body"></div>${noticeLine('archive-sheet-notice', 'archive-sheet-notice')}</section></div>
  <input id="archive-import-file" type="file" accept=".gtvsave,.json,application/json" aria-label="Choose a save file" hidden>
</section>`;

/**
 * A standard save screen: Autosave, eight save slots and Backups in one list. The caller
 * supplies validated summaries and owns every read and write. Mutations are emitted with the
 * record token as it was shown; pending(true) blocks repeats. notice(..., 'success') closes the
 * open dialog, errors keep it open. Route menu/controller Back through cancel() first.
 */
export class SaveArchiveView {
  private model?: SaveArchiveViewModel;
  private busy = false;
  private active = false;
  private sheet: Sheet | null = null;
  private returnKey = '';
  private listMarkup = '';
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly abort = new AbortController();

  constructor(private readonly root: HTMLElement, private readonly callback: (event: SaveArchiveEvent) => void) {
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-archive-action]');
      if (!button || !root.contains(button) || button.disabled) return;
      event.preventDefault(); event.stopPropagation();
      this.handle(button.dataset.archiveAction!, button.dataset.value ?? '');
    }, { signal: this.abort.signal });
    root.addEventListener('keydown', event => this.keydown(event), { signal: this.abort.signal });
    const destinationChanged = (event: Event) => {
      if ((event.target as HTMLElement).id === 'archive-destination') this.destinationWarning();
    };
    root.addEventListener('input', destinationChanged, { signal: this.abort.signal });
    root.addEventListener('change', destinationChanged, { signal: this.abort.signal });
    this.el<HTMLInputElement>('archive-import-file').addEventListener('change', event => {
      const input = event.target as HTMLInputElement, file = input.files?.[0];
      input.value = '';
      if (file && !this.busy && this.active) this.callback({ type: 'import-file', file });
    }, { signal: this.abort.signal });
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T { return this.root.querySelector<T>(`#${id}`)!; }
  private entry(id: string): SaveArchiveEntry | undefined { return this.model?.entries.find(candidate => candidate.id === id); }

  open(model?: SaveArchiveViewModel): void {
    this.active = true; this.busy = false; this.sheet = null; this.returnKey = ''; this.listMarkup = ''; this.model = undefined;
    this.el('archive-content').inert = false; this.el('archive-sheet-layer').hidden = true;
    this.el('archive-notice').hidden = true; this.root.removeAttribute('aria-busy');
    if (model) this.render(model);
  }

  close(): void {
    this.active = false; this.busy = false; this.sheet = null; this.returnKey = '';
    clearTimeout(this.toastTimer);
    this.el('archive-content').inert = false; this.el('archive-sheet-layer').hidden = true;
    this.el<HTMLInputElement>('archive-import-file').value = '';
    this.root.removeAttribute('aria-busy');
  }

  dispose(): void { this.close(); this.abort.abort(); }

  render(model: SaveArchiveViewModel): void {
    const previousImport = this.model?.importPreview;
    this.model = model;
    const pause = model.context === 'pause';
    this.root.dataset.context = model.context ?? 'pause';
    text(this.el('save-archive-title'), pause ? 'Save / Load' : model.context === 'standalone' ? 'Saved games' : 'Load game');
    const status = this.el('archive-status'), reason = model.storageError || (pause && !model.canSave ? model.saveReason : '') || '';
    status.hidden = !reason; writeNotice(status, reason, model.storageError ? 'error' : 'info');
    this.renderList(model, pause);
    const fresh = model.importPreview && (!previousImport || previousImport.fileName !== model.importPreview.fileName
      || previousImport.summary.savedAt !== model.importPreview.summary.savedAt);
    if (model.importPreview && fresh && (!this.sheet || this.sheet.kind === 'import')) this.showSheet({ kind: 'import', preview: model.importPreview });
    else if (model.importPreview && this.sheet?.kind === 'import') {
      // Another tab can change the slots while this dialog is open: refresh only the choices.
      const destination = this.el<HTMLSelectElement>('archive-destination'), markup = this.slotOptions(destination.value);
      if (destination.innerHTML !== markup) destination.innerHTML = markup;
      this.destinationWarning();
    } else if (!model.importPreview && this.sheet?.kind === 'import') this.hideSheet();
    this.applyBusy();
  }

  /** Focus a row after an operation; while a dialog is open, it becomes the dialog's return point. */
  select(id: string): void {
    const key = `${this.entry(id)?.status === 'empty' ? 'save' : 'load'}:${id}`;
    if (this.sheet) { this.returnKey = key; return; }
    if (this.active && !this.busy) this.focusKey(key) || this.focusRow(id);
  }

  pending(value: boolean): void {
    this.busy = value; this.root.setAttribute('aria-busy', String(value)); this.applyBusy();
    if (!value && this.active && this.sheet && !this.el('archive-sheet').contains(document.activeElement)) this.focusSheet();
    if (!value && this.active && !this.sheet && !this.root.contains(document.activeElement)) this.focusReturn();
  }

  notice(message: string, tone: NoticeTone = 'info'): void {
    if (tone === 'success') { this.busy = false; this.hideSheet(); }
    const target = this.sheet ? this.el('archive-sheet-notice') : this.el('archive-notice');
    for (const element of [this.el('archive-notice'), this.el('archive-sheet-notice')]) element.hidden = element !== target || !message;
    writeNotice(target, message, tone);
    clearTimeout(this.toastTimer);
    if (target.id === 'archive-notice' && message) this.toastTimer = setTimeout(() => { target.hidden = true; }, tone === 'error' ? 9000 : 4500);
    this.applyBusy();
  }

  /** True when Back was consumed by a dialog or an operation in flight. */
  cancel(): boolean {
    if (this.busy) return true;
    if (!this.sheet) return false;
    const imported = this.sheet.kind === 'import';
    this.hideSheet();
    if (imported) this.callback({ type: 'cancel-import' });
    return true;
  }

  private renderList(model: SaveArchiveViewModel, pause: boolean): void {
    const autosave = model.entries.find(entry => entry.kind === 'continue' && entry.status !== 'empty');
    const slots = model.entries.filter(entry => entry.kind === 'manual');
    const backups = model.entries.filter(entry => (entry.kind === 'safety' || entry.kind === 'recovery') && entry.status !== 'empty');
    const group = (id: string, title: string, mark: Sign, body: string, count = '') =>
      `<section class="save-group" aria-labelledby="save-group-${id}"><h3 id="save-group-${id}" class="save-group-title">${sign(mark)}<span>${title}</span>${count ? `<small>${count}</small>` : ''}</h3>${body}</section>`;
    const markup = group('auto', 'Autosave', 'save-auto', autosave ? this.row(autosave, pause)
      : `<p class="save-empty">${pause ? 'Your game has not autosaved yet.' : 'No autosave yet. Your game saves automatically as you play.'}</p>`)
      + group('slots', 'Saved games', 'save-index', slots.map(entry => this.row(entry, pause)).join(''), `${slots.filter(entry => entry.status !== 'empty').length} / ${slots.length} used`)
      + group('backups', 'Backups', 'save-backup', backups.map(entry => this.row(entry, pause)).join('')
        || '<p class="save-empty">The game backs up your current game automatically before you load a save or start a new game.</p>');
    if (markup === this.listMarkup) return;
    const focused = this.activeKey();
    this.listMarkup = markup;
    const list = this.el('archive-list');
    list.innerHTML = markup;
    // An empty or read-only register can still be scrolled with a keyboard or controller.
    list.tabIndex = list.querySelector('button:not(:disabled)') ? -1 : 0;
    if (focused && !this.sheet) this.focusKey(focused);
  }

  private row(entry: SaveArchiveEntry, pause: boolean): string {
    const summary = entry.status === 'ready' ? entry.summary : undefined, title = titleOf(entry);
    const number = slotNumber(entry);
    const rowSign: Sign = entry.status === 'corrupt' ? 'save-damaged' : entry.kind === 'continue' ? 'save-auto' : entry.kind === 'manual' ? 'save-disk' : 'save-backup';
    const detail = summary ? (title.startsWith(summary.title) ? summary.objective : [summary.title, summary.objective].filter(Boolean).join(' · ')) : entry.status === 'corrupt' ? entry.error ?? 'This save could not be read.'
      : pause && entry.canWrite ? 'Save your game here.' : '';
    const meta = summary ? [summary.protagonist, summary.location, money(summary.cash), playTime(summary.playTime),
      summary.mode === 'free-roam' ? 'Free roam' : '', summary.completedEndings.length ? summary.completedEndings.length + (summary.completedEndings.length === 1 ? ' ending' : ' endings') : '']
      .filter(Boolean).join(' · ') : '';
    const button = (action: 'load' | 'save' | 'more', caption: string, aria: string, primary = false, disabled = false) =>
      `<button type="button" class="archive-button${primary ? ' primary-button' : ''}" data-archive-action="${action}" data-value="${escape(entry.id)}" aria-label="${escape(aria)}"${disabled ? ' disabled' : ''}>${sign(actionSigns[action])}<span>${caption}</span></button>`;
    const actions: string[] = [];
    if (entry.status === 'ready' && entry.canLoad) actions.push(button('load', entry.kind === 'continue' && pause ? 'Reload' : 'Load', (entry.kind === 'continue' && pause ? 'Reload ' : 'Load ') + placeOf(entry), true));
    if (pause && entry.kind === 'manual' && entry.canWrite) actions.push(button('save', entry.status === 'empty' ? 'Save here' : 'Save', 'Save to slot ' + slotNumber(entry), entry.status === 'empty', !this.model?.canSave || !this.model.current));
    if (entry.status !== 'empty' && (entry.canExport || entry.canRename || entry.canDelete)) actions.push(button('more', 'More', 'More options for ' + placeOf(entry)));
    return `<article class="save-row" data-status="${entry.status}" data-kind="${entry.kind}" data-row="${escape(entry.id)}" aria-label="${escape(number ? 'Slot ' + number + ' · ' + title : title)}">`
      + `<span class="save-row-label" aria-hidden="true">${number ? `<b>${escape(number.padStart(2, '0'))}</b>` : sign(rowSign)}${number && entry.status === 'corrupt' ? sign('save-damaged') : ''}</span>`
      + `<div class="save-row-info"><strong>${escape(title)}</strong>${detail ? `<span>${escape(detail)}</span>` : ''}${summary ? `<small class="save-row-meta">${escape(meta)} ${recordTime(summary.savedAt)}</small>` : ''}`
      + `${entry.note && entry.kind !== 'continue' ? `<small class="save-row-note">${escape(entry.note)}</small>` : ''}</div>`
      + `<div class="save-row-actions">${actions.join('')}</div></article>`;
  }

  private handle(action: string, value: string): void {
    if (!this.active || this.busy) return;
    if (action === 'close') { if (!this.cancel()) this.callback({ type: 'close' }); return; }
    if (action === 'cancel') { this.cancel(); return; }
    if (action === 'confirm') { this.confirm(); return; }
    const model = this.model;
    if (this.sheet?.kind === 'more' && model) {
      const entry = this.sheet.entry;
      if (action === 'rename') this.showSheet({ kind: 'rename', entry });
      else if (action === 'delete') this.showSheet({ kind: 'delete', entry });
      else if (action === 'export') { this.hideSheet(); this.callback({ type: 'export', entryId: entry.id, expectedToken: entry.token }); }
      return;
    }
    if (this.sheet) return;
    if (action === 'choose-import') { this.returnKey = 'choose-import'; this.el<HTMLInputElement>('archive-import-file').click(); return; }
    if (action === 'refresh') { this.callback({ type: 'refresh' }); return; }
    const entry = this.entry(value);
    if (!model || !entry) return;
    this.returnKey = `${action}:${entry.id}`;
    if (action === 'save' && entry.kind === 'manual' && entry.canWrite && model.canSave && model.current && model.currentToken !== null) {
      const name = autoName(model.current);
      if (entry.status === 'empty') this.callback({ type: 'save', slotId: entry.id, name, expectedToken: entry.token, expectedSourceToken: model.currentToken, expectedSelection: model.selectionToken });
      else this.showSheet({ kind: 'overwrite', entry: copyOf(entry), name, sourceToken: model.currentToken, selectionToken: model.selectionToken });
    } else if (action === 'load' && entry.canLoad && entry.status === 'ready') {
      // A running game loses play since its last autosave, so it confirms; the title screen loads at once.
      if (model.context === 'pause') this.showSheet({ kind: 'load', entry: copyOf(entry), selectionToken: model.selectionToken });
      else this.callback({ type: 'load', entryId: entry.id, expectedToken: entry.token, expectedSelection: model.selectionToken });
    } else if (action === 'more' && entry.status !== 'empty') this.showSheet({ kind: 'more', entry: copyOf(entry) });
  }

  private confirm(): void {
    const sheet = this.sheet;
    if (!sheet || this.busy) return;
    if (sheet.kind === 'overwrite') this.callback({ type: 'save', slotId: sheet.entry.id, name: sheet.name, expectedToken: sheet.entry.token, expectedSourceToken: sheet.sourceToken, expectedSelection: sheet.selectionToken });
    else if (sheet.kind === 'load') this.callback({ type: 'load', entryId: sheet.entry.id, expectedToken: sheet.entry.token, expectedSelection: sheet.selectionToken });
    else if (sheet.kind === 'delete') this.callback({ type: 'delete', entryId: sheet.entry.id, expectedToken: sheet.entry.token });
    else if (sheet.kind === 'rename') {
      const input = this.el<HTMLInputElement>('archive-name'), name = cleanName(input.value);
      if (!name) { input.setCustomValidity('Enter a name.'); input.reportValidity(); input.focus(); return; }
      this.callback({ type: 'rename', entryId: sheet.entry.id, name, expectedToken: sheet.entry.token });
    } else if (sheet.kind === 'import') {
      const slot = this.entry(this.el<HTMLSelectElement>('archive-destination').value);
      if (!slot || slot.kind !== 'manual' || !slot.canWrite) { this.notice('Choose a slot for this save.', 'error'); return; }
      this.callback({ type: 'import', slotId: slot.id, name: cleanName(sheet.preview.name) || 'Imported save', expectedToken: slot.token });
    }
  }

  private showSheet(sheet: Sheet): void {
    if (!this.sheet && !this.returnKey) this.returnKey = this.activeKey();
    this.sheet = sheet;
    this.el('archive-content').inert = true; this.el('archive-sheet-layer').hidden = false;
    this.el('archive-notice').hidden = true; this.el('archive-sheet-notice').hidden = true;
    this.el('archive-sheet').dataset.kind = sheet.kind;
    this.el('archive-sheet-body').innerHTML = this.sheetMarkup(sheet);
    if (sheet.kind === 'import') this.destinationWarning();
    this.applyBusy();
    this.focusSheet();
  }

  private hideSheet(): void {
    if (!this.sheet) return;
    this.sheet = null; this.el('archive-sheet-layer').hidden = true; this.el('archive-content').inert = false;
    this.el('archive-sheet-notice').hidden = true;
    if (!this.busy) this.focusReturn();
  }

  private sheetMarkup(sheet: Sheet): string {
    // The dialog heading often already names the chapter; the card then leads with the objective instead.
    const compact = (summary: ArchiveSummary, heading = '') => `<p class="save-sheet-summary"><strong>${escape(
      summary.title && heading.includes(summary.title) ? summary.objective : summary.title)}</strong><span>${escape(
      [summary.protagonist, summary.location, money(summary.cash), playTime(summary.playTime), savedDate(summary.savedAt)].filter(Boolean).join(' · '))}</span></p>`;
    const mark = actionSigns[sheet.kind];
    const actions = (confirm: string, danger = false, cancel = 'Cancel') => `<div class="archive-sheet-actions"><button type="button" id="archive-sheet-cancel" class="archive-button" data-archive-action="cancel">${cancel}</button>`
      + `<button type="button" id="archive-sheet-confirm" class="archive-button ${danger ? 'archive-button-danger' : 'primary-button'}" data-archive-action="confirm">${sign(mark)}<span>${confirm}</span></button></div>`;
    const title = (value: string) => `<h3 id="archive-sheet-title"><span class="archive-sheet-mark">${sign(mark)}</span><span>${escape(value)}</span></h3>`;
    const copy = (value: string) => `<p class="archive-sheet-copy">${escape(value)}</p>`;
    if (sheet.kind === 'overwrite') return title(`Overwrite slot ${slotNumber(sheet.entry)}?`)
      + copy(`“${sheet.entry.name}” will be replaced by your current game.`) + (this.model?.current ? compact(this.model.current) : '') + actions('Overwrite', true);
    if (sheet.kind === 'load') {
      const reload = sheet.entry.kind === 'continue';
      return title(reload ? 'Reload your autosave?' : `Load “${titleOf(sheet.entry)}”?`)
        + copy(reload ? 'Anything since your last autosave will be lost.' : 'Anything since your last autosave will be lost. Your current game is backed up under Backups first.')
        + (sheet.entry.summary ? compact(sheet.entry.summary, reload ? '' : titleOf(sheet.entry)) : '') + actions(reload ? 'Reload' : 'Load');
    }
    if (sheet.kind === 'more') {
      const entry = sheet.entry, item = (action: 'rename' | 'export' | 'delete', caption: string, danger = false) =>
        `<button type="button" class="archive-button${danger ? ' archive-button-danger' : ''}" data-archive-action="${action}">${sign(actionSigns[action])}<span>${caption}</span></button>`;
      return title(entry.kind === 'manual' ? `Slot ${slotNumber(entry)} · ${titleOf(entry)}` : titleOf(entry))
        + (entry.status === 'corrupt' ? copy((entry.error ?? 'This save could not be read.') + ' Export keeps its original data.') : entry.summary ? compact(entry.summary, titleOf(entry)) : '')
        + `<div class="archive-sheet-menu">${[entry.canRename && entry.status === 'ready' ? item('rename', 'Rename') : '',
          entry.canExport ? item('export', entry.status === 'corrupt' ? 'Export original data' : 'Export save file') : '',
          entry.canDelete ? item('delete', 'Delete', true) : ''].join('')}</div>`
        + `<div class="archive-sheet-actions"><button type="button" id="archive-sheet-cancel" class="archive-button" data-archive-action="cancel">Close</button></div>`;
    }
    if (sheet.kind === 'rename') return title('Rename save')
      + `<label class="archive-name-label" for="archive-name">Name</label><input class="archive-name-input" id="archive-name" type="text" maxlength="${ARCHIVE_NAME_LIMIT}" autocomplete="off" spellcheck="false" value="${escape(sheet.entry.name)}">`
      + actions('Rename');
    if (sheet.kind === 'delete') return title(`Delete “${titleOf(sheet.entry)}”?`)
      + copy('This can’t be undone. Export it first if you might want it later.') + actions('Delete', true);
    return title('Import save file') + copy(sheet.preview.fileName) + compact(sheet.preview.summary)
      + `<label class="archive-name-label" for="archive-destination">Import into</label><select id="archive-destination" class="archive-destination">${this.slotOptions('')}</select>`
      + `<p id="archive-destination-warning" class="archive-sheet-warning" hidden></p>` + actions('Import');
  }

  private slotOptions(selected: string): string {
    const slots = this.model?.entries.filter(entry => entry.kind === 'manual' && entry.canWrite) ?? [];
    const chosen = slots.some(entry => entry.id === selected) ? selected : slots.find(entry => entry.status === 'empty')?.id ?? '';
    return (chosen ? '' : '<option value="" selected disabled>Choose a slot</option>') + slots.map(entry =>
      `<option value="${escape(entry.id)}"${entry.id === chosen ? ' selected' : ''}>Slot ${slotNumber(entry)} · ${escape(entry.status === 'empty' ? 'Empty' : entry.name)}</option>`).join('');
  }

  private destinationWarning(): void {
    const select = this.root.querySelector<HTMLSelectElement>('#archive-destination'), warning = this.root.querySelector<HTMLElement>('#archive-destination-warning');
    if (!select || !warning) return;
    const entry = this.entry(select.value), slots = this.model?.entries.filter(candidate => candidate.kind === 'manual' && candidate.canWrite) ?? [];
    const message = !slots.length ? 'No slot can be written. Delete or export a save first.'
      : entry && entry.status !== 'empty' ? `This replaces “${entry.name}” in slot ${slotNumber(entry)}.` : '';
    warning.hidden = !message; text(warning, message);
  }

  private applyBusy(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('button')) {
      if (this.busy) { if (!button.disabled) { button.dataset.archiveBusy = 'true'; button.disabled = true; } }
      else if (button.dataset.archiveBusy) { delete button.dataset.archiveBusy; button.disabled = false; }
    }
    for (const field of this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.archive-name-input,.archive-destination')) field.disabled = this.busy;
    if (!this.busy && this.model) for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-archive-action="save"]'))
      button.disabled = !this.model.canSave || !this.model.current;
  }

  private activeKey(): string {
    const element = document.activeElement instanceof HTMLElement && this.el('archive-list').contains(document.activeElement)
      ? document.activeElement.closest<HTMLElement>('[data-archive-action]') : null;
    return element ? `${element.dataset.archiveAction}:${element.dataset.value ?? ''}` : '';
  }

  private focusKey(key: string): boolean {
    const [action, ...rest] = key.split(':'), value = rest.join(':');
    const button = [...this.el('archive-list').querySelectorAll<HTMLButtonElement>(`[data-archive-action="${action}"]`)]
      .find(candidate => candidate.dataset.value === value && !candidate.disabled);
    if (!button) return false;
    button.focus({ preventScroll: true }); button.scrollIntoView({ block: 'nearest' }); return true;
  }

  private focusRow(id: string): boolean {
    const row = [...this.el('archive-list').querySelectorAll<HTMLElement>('[data-row]')].find(candidate => candidate.dataset.row === id);
    const button = row?.querySelector<HTMLButtonElement>('button:not(:disabled)');
    if (!button) return false;
    button.focus({ preventScroll: true }); button.scrollIntoView({ block: 'nearest' }); return true;
  }

  private focusReturn(): void {
    if (!this.active) return;
    const key = this.returnKey; this.returnKey = '';
    if (key === 'choose-import') {
      this.root.querySelector<HTMLButtonElement>('[data-archive-action="choose-import"]')?.focus();
      return;
    }
    if (key && (this.focusKey(key) || this.focusRow(key.slice(key.indexOf(':') + 1)))) return;
    const first = this.el('archive-list').querySelector<HTMLButtonElement>('button:not(:disabled)');
    (first ?? this.el('archive-list')).focus({ preventScroll: true });
  }

  private focusSheet(): void {
    if (!this.sheet || !this.active || this.busy) return;
    const input = this.root.querySelector<HTMLInputElement>('#archive-name');
    if (input) { input.focus(); input.select(); return; }
    // Destructive choices start on Cancel; everything else starts on its first action.
    const destructive = this.sheet.kind === 'overwrite' || this.sheet.kind === 'delete';
    const first = destructive ? null : this.el('archive-sheet').querySelector<HTMLElement>('.archive-sheet-menu button,#archive-destination,#archive-sheet-confirm');
    (first ?? this.root.querySelector<HTMLButtonElement>('#archive-sheet-cancel'))?.focus();
  }

  private keydown(event: KeyboardEvent): void {
    if (!this.active || event.defaultPrevented) return;
    // The game's menu owns Escape / controller Back and calls cancel().
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.id === 'archive-name') {
      event.preventDefault(); event.stopPropagation();
      if (!this.busy) this.confirm();
      return;
    }
    if (event.target instanceof HTMLInputElement && event.target.id === 'archive-name') event.target.setCustomValidity('');
    if (event.key !== 'Tab') return;
    const scope = this.sheet ? this.el('archive-sheet') : this.el('archive-content');
    const controls = [...scope.querySelectorAll<HTMLElement>('button,input,select,[data-scroll-panel]')]
      .filter(element => !element.closest('[hidden],[inert]') && !(element as HTMLButtonElement).disabled && element.tabIndex >= 0);
    const first = controls[0], last = controls[controls.length - 1];
    if (!first) { event.preventDefault(); return; }
    if (!controls.includes(document.activeElement as HTMLElement) || event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    }
  }
}
