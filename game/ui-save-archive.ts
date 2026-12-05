import { ARCHIVE_NAME_LIMIT, type ArchiveSummary } from './save-archive';
import { sign } from './ui-art';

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
type Sheet =
  | { kind: 'save'; entry: SaveArchiveEntry; source: ArchiveSummary; sourceToken: string; selectionToken: string | null }
  | { kind: 'load'; entry: SaveArchiveEntry; selectionToken: string | null; hasCurrent: boolean }
  | { kind: 'rename'; entry: SaveArchiveEntry }
  | { kind: 'delete'; entry: SaveArchiveEntry }
  | { kind: 'import'; preview: ImportPreview }
  | { kind: 'import-confirm'; preview: ImportPreview; entry: SaveArchiveEntry; name: string };

const escape = (value: string): string => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);
const text = (element: HTMLElement, value: string): void => { if (element.textContent !== value) element.textContent = value; };
const money = (value: number): string => '$' + Math.round(value).toLocaleString('en-US');
const slotNumber = (entry: SaveArchiveEntry): string => entry.kind === 'manual' ? entry.id.replace(/^slot-/, '').padStart(2, '0') : '';
const playTime = (seconds: number): string => {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};
const savedDate = (timestamp: number, short = false): string => {
  if (!timestamp || !Number.isFinite(timestamp)) return short ? 'Date unavailable' : 'Checkpoint date unavailable';
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return short ? 'Date unavailable' : 'Checkpoint date unavailable';
  return date.toLocaleString(undefined, short
    ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const modeLabel = (summary: ArchiveSummary): string => summary.mode === 'free-roam' ? 'Postgame free roam' : 'Campaign';
const suggestedName = (summary: ArchiveSummary): string => [...`${summary.chapter} · ${summary.location}`].slice(0, ARCHIVE_NAME_LIMIT).join('');
// The lease can contain the original bytes. Keep that immutable string by reference;
// visual signatures and confirmation copies should never reserialize a whole save.
const entryVisual = (entry: SaveArchiveEntry) => ({ id: entry.id, kind: entry.kind, name: entry.name, status: entry.status,
  summary: entry.summary, error: entry.error, canLoad: entry.canLoad, canExport: entry.canExport, canWrite: entry.canWrite,
  canRename: entry.canRename, canDelete: entry.canDelete, note: entry.note });
const snapshotEntry = (entry: SaveArchiveEntry): SaveArchiveEntry => ({ ...entryVisual(entry), token: entry.token,
  summary: entry.summary ? { ...entry.summary, completedEndings: [...entry.summary.completedEndings] } : undefined });

export const saveArchivePanel = `<section id="save-archive-screen" class="modal save-archive-panel" role="dialog" aria-modal="true" aria-labelledby="save-archive-title" aria-describedby="archive-purpose" hidden>
  <div id="archive-content" class="archive-content">
    <header class="archive-masthead">
      <div class="archive-seal" aria-hidden="true">${sign('journal')}<span>V.B.</span></div>
      <div class="archive-brand"><p>RISING TIDES: SYNDICATE <span>/ PERSONAL RECORDS</span></p><h2 id="save-archive-title">Campaign archive</h2><p id="archive-purpose">A life in the city. Keep your place.</p></div>
      <button type="button" class="archive-close" data-archive-action="close" aria-label="Close campaign archive">${sign('close')}<span>CLOSE</span></button>
    </header>
    <section class="archive-current" aria-label="Checkpoint available to archive">
      <span class="archive-current-icon" aria-hidden="true">${sign('save')}</span>
      <div class="archive-current-copy"><p id="archive-current-label">CURRENT CHECKPOINT</p><strong id="archive-current-title">No checkpoint on file.</strong><span id="archive-current-detail">Your next shift starts a new record.</span></div>
      <button type="button" id="archive-keep-current" class="archive-button archive-button-primary" data-archive-action="keep-current">Keep this checkpoint ${sign('right')}</button>
    </section>
    <p id="archive-checkpoint-note" class="archive-checkpoint-note">Archives restore a saved checkpoint, including its recorded progress. They do not freeze the current frame.</p>
    <div id="archive-storage-error" class="archive-storage-error" role="status" aria-live="polite" hidden></div>
    <nav class="archive-tabs" aria-label="Choose archive records">
      <div class="archive-tab-group"><button type="button" id="archive-tab-manual" data-archive-action="tab" data-value="manual" aria-pressed="true">Kept checkpoints <b id="archive-kept-count">0 / 8</b></button><button type="button" id="archive-tab-recovery" data-archive-action="tab" data-value="recovery" aria-pressed="false">Recovery <b id="archive-recovery-count">0</b></button></div>
      <div class="archive-tools"><button type="button" data-archive-action="choose-import">${sign('case')}<span>Import file</span></button><button type="button" class="archive-refresh" data-archive-action="refresh" aria-label="Refresh saved records">${sign('reset')}</button></div>
    </nav>
    <div class="archive-layout">
      <aside class="archive-index" aria-label="Checkpoint index"><div class="archive-index-heading"><span id="archive-index-title">YOUR PRIVATE FILES</span><span id="archive-index-subtitle">01 — 08</span></div><div id="archive-list" class="archive-list" role="group" aria-label="Select a checkpoint"></div><p id="archive-index-note" class="archive-index-note">Kept checkpoints stay here until you replace or delete them. Automatic saves use their own records.</p></aside>
      <article id="archive-detail" class="archive-detail" data-scroll-panel tabindex="0" role="region" aria-label="Selected checkpoint"></article>
    </div>
    <footer class="archive-footer"><span>${sign('lock')} <span>YOUR RECORDS · ON THIS DEVICE</span></span><span><kbd>ESC</kbd> CLOSE <i></i><kbd>TAB</kbd> BROWSE</span></footer>
  </div>
  <p id="archive-notice" class="archive-notice" role="status" aria-live="polite" aria-atomic="true" hidden></p>
  <div id="archive-sheet-layer" class="archive-sheet-layer" hidden><section id="archive-sheet" class="archive-sheet" role="alertdialog" aria-modal="true" aria-labelledby="archive-sheet-title" aria-describedby="archive-sheet-copy"><div id="archive-sheet-body"></div><p id="archive-sheet-notice" class="archive-sheet-notice" role="status" aria-live="polite" aria-atomic="true" hidden></p></section></div>
  <input id="archive-import-file" type="file" accept=".json,.gtvsave,application/json" aria-label="Choose a campaign archive file" hidden>
</section>`;

/**
 * Dumb archive view. The caller supplies validated summaries and owns every I/O operation.
 * open/render do not read saves or run the simulation. Mutations and loads are emitted only
 * after the named confirmation; their expectedToken is the record as the sheet opened.
 * pending(true) blocks repeat submissions. notice(..., 'success') dismisses the sheet;
 * errors keep it open. Route menu/controller Back through cancel() before closing the view.
 */
export class SaveArchiveView {
  private model?: SaveArchiveViewModel;
  private selected = '';
  private group: 'manual' | 'recovery' = 'manual';
  private busy = false;
  private sheet: Sheet | null = null;
  private returnFocus: HTMLElement | null = null;
  private pendingFocus: HTMLElement | null = null;
  private focusPending = false;
  private sheetFocusPending = false;
  private importName = '';
  private importSlot = '';
  private active = false;
  private signature = '';
  private listSignature = '';
  private detailSelection = '';
  private readonly abort = new AbortController();

  constructor(private readonly root: HTMLElement, private readonly callback: (event: SaveArchiveEvent) => void) {
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-archive-action]');
      if (!button || !root.contains(button) || button.disabled) return;
      event.preventDefault(); event.stopPropagation();
      this.handle(button.dataset.archiveAction!, button.dataset.value ?? '');
    }, { signal: this.abort.signal });
    root.addEventListener('keydown', event => this.keydown(event), { signal: this.abort.signal });
    this.el<HTMLInputElement>('archive-import-file').addEventListener('change', event => {
      const input = event.target as HTMLInputElement, file = input.files?.[0];
      input.value = '';
      if (file && !this.busy && this.active) this.callback({ type: 'import-file', file });
    }, { signal: this.abort.signal });
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T { return this.root.querySelector<T>(`#${id}`)!; }

  open(model?: SaveArchiveViewModel): void {
    this.active = true; this.busy = false; this.sheet = null; this.signature = ''; this.listSignature = '';
    this.detailSelection = '';
    this.returnFocus = null; this.pendingFocus = null; this.focusPending = false; this.sheetFocusPending = false;
    this.model = undefined;
    this.el('archive-content').inert = false; this.el('archive-sheet-layer').hidden = true;
    this.el('archive-notice').hidden = true; this.root.removeAttribute('aria-busy');
    if (model) this.render(model);
  }

  close(): void {
    this.active = false; this.busy = false; this.sheet = null; this.returnFocus = null; this.pendingFocus = null;
    this.focusPending = false; this.sheetFocusPending = false;
    this.el('archive-content').inert = false; this.el('archive-sheet-layer').hidden = true;
    this.el<HTMLInputElement>('archive-import-file').value = '';
    this.root.removeAttribute('aria-busy'); this.signature = '';
  }

  dispose(): void { this.close(); this.abort.abort(); }

  render(model: SaveArchiveViewModel): void {
    const previousImport = this.model?.importPreview;
    this.model = model;
    const entries = model.entries.filter(entry => this.group === 'manual' ? entry.kind === 'manual' : entry.kind !== 'manual');
    if (!entries.some(entry => entry.id === this.selected)) this.selected = entries.find(entry => entry.status === 'ready')?.id ?? entries[0]?.id ?? '';
    this.root.dataset.context = model.context ?? 'pause';
    const current = model.current;
    text(this.el('archive-current-title'), current ? current.title || current.chapter : 'No checkpoint on file.');
    text(this.el('archive-current-detail'), current ? `${current.protagonist} · ${current.location} · ${playTime(current.playTime)}` : 'Start a shift, or import a record you already kept.');
    text(this.el('archive-current-label'), model.context === 'standalone' ? 'CONTINUE / ON THIS DEVICE' : 'CURRENT CHECKPOINT');
    const keep = this.el<HTMLButtonElement>('archive-keep-current');
    keep.disabled = !model.canSave || !current || this.busy;
    text(this.el('archive-checkpoint-note'), !model.canSave && model.saveReason ? model.saveReason
      : 'Archives restore a saved checkpoint, including its recorded progress. They do not freeze the current frame.');
    const storageError = this.el('archive-storage-error');
    storageError.hidden = !model.storageError;
    text(storageError, model.storageError ?? '');
    const manual = model.entries.filter(entry => entry.kind === 'manual');
    text(this.el('archive-kept-count'), `${manual.filter(entry => entry.status !== 'empty').length} / ${manual.length || 8}`);
    text(this.el('archive-recovery-count'), String(model.entries.filter(entry => entry.kind !== 'manual' && entry.status !== 'empty').length));
    this.el('archive-tab-manual').setAttribute('aria-pressed', String(this.group === 'manual'));
    this.el('archive-tab-recovery').setAttribute('aria-pressed', String(this.group === 'recovery'));
    text(this.el('archive-index-title'), this.group === 'manual' ? 'YOUR PRIVATE FILES' : 'A WAY BACK');
    text(this.el('archive-index-subtitle'), this.group === 'manual' ? '01 — 08' : 'AUTOMATIC RECORDS');
    text(this.el('archive-index-note'), this.group === 'manual'
      ? 'Kept checkpoints stay here until you replace or delete them. Automatic saves use their own records.'
      : 'Safety copies protect the shift you leave. Continue and its recovery generations rotate as the game saves.');
    this.renderEntries(entries);
    this.renderDetail(model.entries.find(entry => entry.id === this.selected));
    const detailSelection = `${this.group}:${this.selected}`;
    if (detailSelection !== this.detailSelection) {
      // A new file starts at its heading; updates to the same file keep the
      // player's reading position while storage notifications refresh its data.
      this.el('archive-detail').scrollTop = 0;
      this.detailSelection = detailSelection;
    }
    const freshImport = model.importPreview && (!previousImport || model.importPreview.fileName !== previousImport.fileName
      || model.importPreview.name !== previousImport.name || model.importPreview.summary.savedAt !== previousImport.summary.savedAt);
    if (model.importPreview && freshImport && (!this.sheet || this.sheet.kind === 'import')) {
      this.importName = model.importPreview.name;
      this.importSlot = manual.find(entry => entry.id === this.selected && entry.canWrite)?.id
        ?? manual.find(entry => entry.status === 'empty' && entry.canWrite)?.id ?? manual.find(entry => entry.canWrite)?.id ?? '';
      this.showSheet({ kind: 'import', preview: model.importPreview });
    } else if (model.importPreview && this.sheet?.kind === 'import') {
      // Storage notifications can change the destination list while the player
      // types. Update only the choices, preserving the name and chosen slot.
      const destination = this.el<HTMLSelectElement>('archive-destination');
      const selected = destination.value;
      const markup = this.importOptions(selected);
      if (destination.innerHTML !== markup) destination.innerHTML = markup;
      this.el('archive-import-destination-warning').hidden = manual.some(entry => entry.canWrite);
    } else if (!model.importPreview && (this.sheet?.kind === 'import' || this.sheet?.kind === 'import-confirm')) this.hideSheet();
    this.applyBusy();
  }

  select(id: string): void {
    const entry = this.model?.entries.find(candidate => candidate.id === id);
    // Public selection also follows a completed import while its I/O guard is
    // still raised. Pointer/controller selection is gated in handle().
    if (!entry) return;
    this.group = entry.kind === 'manual' ? 'manual' : 'recovery'; this.selected = id; this.signature = '';
    this.render(this.model!); this.el('archive-detail').scrollTop = 0;
  }

  pending(value: boolean): void {
    if (value && !this.busy) this.pendingFocus = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement)
      ? document.activeElement : null;
    this.busy = value; this.root.setAttribute('aria-busy', String(value)); this.applyBusy();
    if (!value && this.sheet && (this.sheetFocusPending || !this.el('archive-sheet').contains(document.activeElement))) this.focusSheet();
    if (!value && this.focusPending && !this.sheet) this.restoreFocus();
    if (!value && this.active && !this.sheet && !this.root.contains(document.activeElement)) {
      if (this.pendingFocus?.isConnected && !this.pendingFocus.closest('[hidden],[inert]') && !this.pendingFocus.matches(':disabled')) this.pendingFocus.focus();
      if (!this.root.contains(document.activeElement) && !this.focusEntry(this.selected)) this.el<HTMLButtonElement>('archive-tab-manual').focus();
    }
    if (!value) this.pendingFocus = null;
  }

  notice(message: string, tone: NoticeTone = 'info'): void {
    if (tone === 'success') { this.busy = false; this.applyBusy(); this.hideSheet(); }
    for (const id of ['archive-notice', 'archive-sheet-notice']) {
      const element = this.el(id); text(element, message); element.dataset.tone = tone; element.hidden = !message;
    }
    this.applyBusy();
  }

  /** True means Back was consumed by an inner sheet or an in-flight operation. */
  cancel(): boolean {
    if (this.busy) return true;
    if (!this.sheet) return false;
    if (this.sheet.kind === 'import-confirm') {
      const preview = this.sheet.preview;
      this.showSheet({ kind: 'import', preview });
    } else {
      const imported = this.sheet.kind === 'import';
      this.hideSheet();
      if (imported) this.callback({ type: 'cancel-import' });
    }
    return true;
  }

  private renderEntries(entries: readonly SaveArchiveEntry[]): void {
    const signature = JSON.stringify([entries.map(entryVisual), this.selected]);
    if (signature === this.listSignature) return;
    this.listSignature = signature;
    const list = this.el('archive-list');
    const focusedId = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-archive-action="select"]')?.dataset.value;
    const markup = entries.map(entry => {
      const summary = entry.summary;
      const label = entry.status === 'empty' ? 'Available space' : entry.status === 'corrupt' ? 'Unreadable record' : summary?.chapter ?? 'Checkpoint';
      const detail = entry.status === 'ready' && summary ? `${summary.protagonist} · ${summary.location}`
        : entry.status === 'empty' ? entry.kind === 'manual' ? 'Keep a moment worth returning to.' : 'No copy has been made yet.'
          : entry.canDelete ? 'Keep the original file, or remove it.' : 'Export the original for safekeeping.';
      const mark = entry.kind === 'manual' ? slotNumber(entry) : sign(entry.kind === 'safety' ? 'lock' : entry.kind === 'continue' ? 'save' : 'reset');
      return `<button type="button" class="archive-row" data-archive-action="select" data-value="${escape(entry.id)}" data-status="${entry.status}" aria-pressed="${entry.id === this.selected}" aria-controls="archive-detail"><span class="archive-row-mark" aria-hidden="true">${mark}</span><span class="archive-row-copy"><small>${escape(label)}</small><strong>${escape(entry.name)}</strong><span>${escape(detail)}</span>${summary ? `<time>${escape(savedDate(summary.savedAt, true))}</time>` : ''}</span><span class="archive-row-arrow" aria-hidden="true">${sign('right')}</span></button>`;
    }).join('') || '<div class="archive-index-empty"><strong>No records here yet.</strong><p>Automatic recovery copies appear after the game saves.</p></div>';
    if (list.innerHTML !== markup) {
      list.innerHTML = markup;
      if (focusedId && !this.sheet) this.focusEntry(focusedId);
    }
  }

  private renderDetail(entry: SaveArchiveEntry | undefined): void {
    const signature = JSON.stringify([entry && entryVisual(entry), this.model?.canSave, this.model?.current, this.model?.saveReason]);
    if (signature === this.signature) return;
    this.signature = signature;
    const detail = this.el('archive-detail');
    const focusedAction = document.activeElement instanceof HTMLElement && detail.contains(document.activeElement)
      ? document.activeElement.dataset.archiveAction : undefined;
    if (!entry) {
      detail.innerHTML = `<div class="archive-empty-cover"><span class="archive-cover-kicker">PERSONAL RECORDS / VESPER BAY</span><div class="archive-folder-mark" aria-hidden="true">${sign('journal')}</div><h3>Your story belongs here.</h3><p>Choose a record from the index, or import a checkpoint you kept on another device.</p><button type="button" class="archive-button" data-archive-action="choose-import">Import a checkpoint ${sign('right')}</button></div>`;
      return;
    }
    const summary = entry.summary, empty = entry.status === 'empty', corrupt = entry.status === 'corrupt';
    const kind = entry.kind === 'manual' ? `KEPT CHECKPOINT / ${slotNumber(entry)}` : entry.kind === 'safety' ? 'SAFETY COPY / AUTOMATIC' : entry.kind === 'continue' ? 'CONTINUE / LATEST SAVE' : 'RECOVERY / SAVED CHECKPOINT';
    const stamp = corrupt ? 'NEEDS ATTENTION' : empty ? 'UNFILED' : entry.kind === 'safety' ? 'SAFE KEEPING' : 'ON FILE';
    detail.innerHTML = `<div class="archive-record-heading"><span>${escape(kind)}</span><span class="archive-record-stamp" data-status="${entry.status}">${stamp}</span></div>
      <header class="archive-record-title"><p>${empty ? 'THERE IS ROOM FOR ANOTHER CHAPTER.' : corrupt ? 'THE ORIGINAL IS STILL HERE.' : summary ? escape(modeLabel(summary)) : 'PERSONAL RECORD'}<span class="archive-record-folio" aria-hidden="true">${entry.kind === 'manual' ? slotNumber(entry) : entry.kind === 'safety' ? 'S' : 'R'}</span></p><h3>${escape(entry.name)}</h3>${!empty && !corrupt && summary ? `<span class="archive-record-subtitle">${escape(summary.title)}</span>` : ''}</header>
      ${empty ? this.emptyDetail(entry) : corrupt ? this.corruptDetail(entry) : summary ? this.summaryMarkup(summary) : '<p class="archive-record-message">This record has no checkpoint details.</p>'}
      ${entry.note ? `<p class="archive-source-note">${escape(entry.note)}</p>` : ''}
      ${entry.kind === 'safety' ? '<p class="archive-safety-note">Safety copies are maintained automatically. Export a copy to keep it beyond the next load or new game.</p>' : ''}
      <section class="archive-record-actions" aria-label="Actions for selected checkpoint">${this.actionsMarkup(entry)}</section>
      <div class="archive-record-signoff"><span>KEEP THE MOMENT. TAKE THE NEXT ROAD.</span><span>VESPER BAY / 1998</span></div>`;
    if (focusedAction && !this.sheet) detail.querySelector<HTMLButtonElement>(`[data-archive-action="${focusedAction}"]`)?.focus();
  }

  private emptyDetail(entry: SaveArchiveEntry): string {
    return `<div class="archive-empty-record"><span aria-hidden="true">${sign(entry.kind === 'manual' ? 'journal' : 'lock')}</span><div><h4>${entry.kind === 'manual' ? 'A place to keep your progress.' : 'Waiting in the wings.'}</h4><p>${entry.kind === 'manual'
      ? 'Keep the checkpoint shown above, give it a name, and return to it whenever you choose. You can also bring in a saved archive file.'
      : 'This automatic copy will appear when it is needed. Your kept checkpoints remain separate.'}</p></div></div>`;
  }

  private corruptDetail(entry: SaveArchiveEntry): string {
    return `<div class="archive-unreadable">${sign('alert')}<div><h4>This record cannot be opened.</h4><p>${escape(entry.error ?? 'The checkpoint could not be validated. Its original contents have been preserved.')}</p><p>${entry.canDelete ? 'Export the original before deleting it.' : 'Export the original to keep its contents.'} A different record in Recovery may still be usable.</p></div></div>`;
  }

  private summaryMarkup(summary: ArchiveSummary, compact = false): string {
    const endings = summary.completedEndings;
    return `<section class="archive-checkpoint-card${compact ? ' archive-checkpoint-card-compact' : ''}" aria-label="Checkpoint details"><div class="archive-chapter-line"><span>${escape(summary.chapter)}</span><strong>${escape(summary.protagonist)}</strong></div><p class="archive-objective-label">STORY OBJECTIVE</p><p class="archive-objective">${escape(summary.objective || summary.title)}</p><dl class="archive-record-facts"><div><dt>${sign('pin')} LOCATION</dt><dd>${escape(summary.location)}</dd></div><div><dt>${sign('cash')} CASH</dt><dd>${money(summary.cash)}</dd></div><div><dt>${sign('time')} PLAY TIME</dt><dd>${playTime(summary.playTime)}</dd></div><div><dt>${sign('save')} SAVED</dt><dd>${escape(savedDate(summary.savedAt))}</dd></div></dl><div class="archive-continuity"><span>${sign('journal')}${escape(modeLabel(summary))}</span><span>${endings.length ? `${endings.length} ${endings.length === 1 ? 'ending' : 'endings'} recorded` : 'Your choices travel with this checkpoint.'}</span></div>${endings.length ? `<p class="archive-endings">${escape(endings.join(' · '))}</p>` : ''}</section>`;
  }

  private actionsMarkup(entry: SaveArchiveEntry): string {
    const buttons: string[] = [];
    if (entry.status === 'ready' && entry.canLoad) buttons.push(`<button type="button" class="archive-button archive-button-primary" data-archive-action="load">Return to this checkpoint ${sign('right')}</button>`);
    if (entry.kind === 'manual' && entry.canWrite) buttons.push(`<button type="button" class="archive-button${entry.status === 'empty' ? ' archive-button-primary' : ''}" data-archive-action="save"${!this.model?.canSave || !this.model.current ? ' disabled' : ''}>${sign('save')}${entry.status === 'empty' ? 'Keep current checkpoint here' : 'Replace with current checkpoint'}</button>`);
    if (entry.canExport && entry.status !== 'empty') buttons.push(`<button type="button" class="archive-button" data-archive-action="export">${sign('case')}${entry.status === 'corrupt' ? 'Export original file' : 'Export a copy'}</button>`);
    if (entry.kind === 'manual' && entry.status === 'empty' && entry.canWrite) buttons.push(`<button type="button" class="archive-button" data-archive-action="choose-import">${sign('case')}Import into this space</button>`);
    if (entry.canRename && entry.status === 'ready') buttons.push('<button type="button" class="archive-text-button" data-archive-action="rename">Rename this record</button>');
    if (entry.canDelete && entry.status !== 'empty') buttons.push('<button type="button" class="archive-text-button archive-delete" data-archive-action="delete">Delete this record</button>');
    if (entry.kind === 'manual' && entry.canWrite && !this.model?.canSave) buttons.push(`<p class="archive-action-note">${escape(this.model?.saveReason ?? 'Start or continue a shift before keeping its checkpoint here.')}</p>`);
    if (!buttons.length) buttons.push('<p class="archive-action-note">There are no actions for this record yet.</p>');
    return buttons.join('');
  }

  private handle(action: string, value: string): void {
    if (!this.active || this.busy) return;
    const model = this.model;
    if (action === 'cancel') { this.cancel(); return; }
    if (action === 'close') { if (!this.cancel()) this.callback({ type: 'close' }); return; }
    if (this.sheet && action !== 'confirm' && action !== 'import-review') return;
    if (action === 'select') { this.select(value); return; }
    if (action === 'tab' && model && (value === 'manual' || value === 'recovery')) {
      this.group = value; this.signature = ''; this.render(model); this.el('archive-list').scrollTop = 0; return;
    }
    if (action === 'choose-import') { this.el<HTMLInputElement>('archive-import-file').click(); return; }
    if (action === 'refresh') { this.callback({ type: 'refresh' }); return; }
    if (!model) return;
    if (action === 'keep-current') {
      const entry = model.entries.find(item => item.kind === 'manual' && item.status === 'empty' && item.canWrite)
        ?? model.entries.find(item => item.id === this.selected && item.kind === 'manual' && item.canWrite)
        ?? model.entries.find(item => item.kind === 'manual' && item.canWrite);
      if (!entry) { this.notice('No writable archive space is available. Refresh the records and try again.', 'error'); return; }
      this.select(entry.id); this.beginSave(entry); return;
    }
    const entry = model.entries.find(item => item.id === this.selected);
    if (action === 'save' && entry?.canWrite) { this.beginSave(entry); return; }
    if (action === 'load' && entry?.canLoad && entry.status === 'ready') { this.showSheet({ kind: 'load', entry: snapshotEntry(entry), selectionToken: model.selectionToken, hasCurrent: !!model.current }); return; }
    if (action === 'rename' && entry?.canRename && entry.status === 'ready') { this.showSheet({ kind: 'rename', entry: snapshotEntry(entry) }); return; }
    if (action === 'delete' && entry?.canDelete && entry.status !== 'empty') { this.showSheet({ kind: 'delete', entry: snapshotEntry(entry) }); return; }
    if (action === 'export' && entry?.canExport && entry.status !== 'empty') { this.callback({ type: 'export', entryId: entry.id, expectedToken: entry.token }); return; }
    if (action === 'import-review') { this.reviewImport(); return; }
    if (action === 'confirm') this.confirm();
  }

  private beginSave(entry: SaveArchiveEntry): void {
    if (!this.model?.canSave || !this.model.current || this.model.currentToken === null || !entry.canWrite || entry.kind !== 'manual') return;
    this.showSheet({ kind: 'save', entry: snapshotEntry(entry), source: structuredClone(this.model.current),
      sourceToken: this.model.currentToken, selectionToken: this.model.selectionToken });
  }

  private showSheet(sheet: Sheet): void {
    if (!this.sheet) this.returnFocus = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement) ? document.activeElement : null;
    this.sheet = sheet;
    this.el('archive-content').inert = true; this.el('archive-sheet-layer').hidden = false;
    this.el('archive-notice').hidden = true; this.el('archive-sheet-notice').hidden = true;
    this.el('archive-sheet-body').innerHTML = this.sheetMarkup(sheet);
    this.el('archive-sheet').scrollTop = 0;
    this.applyBusy();
    this.sheetFocusPending = true;
    if (!this.busy) this.focusSheet();
  }

  private focusSheet(): void {
    const sheet = this.sheet;
    if (!sheet || !this.active || this.busy) return;
    const input = this.el<HTMLInputElement>('archive-name');
    if (input && (sheet.kind === 'save' || sheet.kind === 'rename' || sheet.kind === 'import')) { input.focus(); input.select(); }
    else this.el<HTMLButtonElement>('archive-sheet-cancel')?.focus();
    this.sheetFocusPending = false;
  }

  private sheetMarkup(sheet: Sheet): string {
    let kicker = 'PERSONAL ARCHIVE', heading = '', copy = '', content = '', confirm = '', dangerous = false;
    const nameField = (name: string, label = 'Name this checkpoint') => `<label class="archive-name-label" for="archive-name">${label}</label><input class="archive-name-input" id="archive-name" type="text" maxlength="${ARCHIVE_NAME_LIMIT}" autocomplete="off" spellcheck="false" value="${escape(name)}" aria-describedby="archive-name-hint"><p id="archive-name-hint" class="archive-field-hint">Up to ${ARCHIVE_NAME_LIMIT} characters. Keep the suggested name or make it your own.</p>`;
    if (sheet.kind === 'save') {
      const replacing = sheet.entry.status !== 'empty';
      kicker = `FILE ${slotNumber(sheet.entry)} / ${replacing ? 'REPLACE RECORD' : 'KEEP CHECKPOINT'}`;
      heading = replacing ? `Replace “${sheet.entry.name}”?` : 'Keep a place to return to.';
      copy = replacing ? `This replaces the record in slot ${slotNumber(sheet.entry)} with the current saved checkpoint. Export the old record first if you want to keep it.`
        : `The current saved checkpoint will be kept in slot ${slotNumber(sheet.entry)}. Future automatic saves will leave this copy alone.`;
      content = this.summaryMarkup(sheet.source, true) + nameField(suggestedName(sheet.source));
      confirm = replacing ? 'Replace this record' : 'Keep this checkpoint'; dangerous = replacing;
    } else if (sheet.kind === 'load') {
      kicker = 'RETURN TO A CHECKPOINT'; heading = `Return to “${sheet.entry.name}”?`;
      copy = sheet.hasCurrent
        ? 'The current shift will be replaced by this saved checkpoint. Its last saved checkpoint is kept in Recovery as “Before last load”. Play since that checkpoint is not included.'
        : 'This saved checkpoint will become Continue. Existing checkpoint data stays on this device for recovery. Loading restores the recorded progress, not the exact frame where play stopped.';
      content = sheet.entry.summary ? this.summaryMarkup(sheet.entry.summary, true) : '';
      confirm = 'Load this checkpoint';
    } else if (sheet.kind === 'rename') {
      kicker = `FILE ${slotNumber(sheet.entry)} / RECORD NAME`; heading = 'Give this moment a name.';
      copy = 'Only the archive name changes. The saved checkpoint and its choices stay together.';
      content = nameField(sheet.entry.name); confirm = 'Save this name';
    } else if (sheet.kind === 'delete') {
      kicker = sheet.entry.kind === 'safety' ? 'REMOVE A SAFETY COPY' : 'REMOVE A KEPT RECORD'; heading = `Delete “${sheet.entry.name}”?`;
      copy = sheet.entry.kind === 'safety'
        ? 'This removes this recovery copy from the device. Export it first if you may need it later. The current Continue and your kept checkpoints remain separate.'
        : 'This removes this archive record from the device. Export a copy first if you may want it later. Continue and the other archive records are separate.';
      content = `<div class="archive-deletion-slip"><span>${sign('journal')}</span><div><strong>${escape(sheet.entry.name)}</strong><p>${escape(sheet.entry.summary ? `${sheet.entry.summary.chapter} · ${sheet.entry.summary.location}` : 'Unreadable original record')}</p></div></div>`;
      confirm = 'Delete this record'; dangerous = true;
    } else if (sheet.kind === 'import') {
      kicker = 'INCOMING FILE / PREVIEW'; heading = 'A checkpoint from another road.';
      copy = 'Review the checkpoint and choose where to keep it. Importing makes an archive copy; it does not start or replace the current shift.';
      const destinations = this.model!.entries.filter(entry => entry.kind === 'manual' && entry.canWrite);
      content = `<p class="archive-import-filename">${sign('case')}<span>${escape(sheet.preview.fileName)}</span></p>${this.summaryMarkup(sheet.preview.summary, true)}<label class="archive-name-label" for="archive-destination">Keep in archive space</label><select id="archive-destination" class="archive-destination">${this.importOptions(this.importSlot)}</select>${nameField(this.importName)}<p id="archive-import-destination-warning" class="archive-sheet-warning"${destinations.length ? ' hidden' : ''}>No archive spaces can be written. Cancel and refresh the records.</p>`;
      confirm = 'Review destination';
    } else {
      const replacing = sheet.entry.status !== 'empty';
      kicker = `IMPORT / FILE ${slotNumber(sheet.entry)}`; heading = replacing ? `Replace “${sheet.entry.name}” with this import?` : `Keep “${sheet.name}” in slot ${slotNumber(sheet.entry)}?`;
      copy = replacing ? 'The selected archive record will be replaced. The current shift stays as it is. Export the old record first if you want to keep it.'
        : 'This saves the imported checkpoint in the selected archive space. Load it from the archive whenever you are ready.';
      content = `<div class="archive-import-receipt"><span>INCOMING RECORD</span><strong>${escape(sheet.name)}</strong><span>DESTINATION</span><strong>Slot ${slotNumber(sheet.entry)}${replacing ? ` · replaces ${escape(sheet.entry.name)}` : ' · empty space'}</strong></div>${this.summaryMarkup(sheet.preview.summary, true)}`;
      confirm = replacing ? 'Replace with this import' : 'Keep this imported checkpoint'; dangerous = replacing;
    }
    return `<p class="archive-sheet-kicker">${escape(kicker)}</p><h3 id="archive-sheet-title">${escape(heading)}</h3><p id="archive-sheet-copy" class="archive-sheet-copy">${escape(copy)}</p>${content}<div class="archive-sheet-actions"><button type="button" id="archive-sheet-cancel" class="archive-button" data-archive-action="cancel">${sheet.kind === 'import-confirm' ? 'Back to preview' : sheet.kind === 'delete' ? 'Keep this record' : 'Cancel'}</button><button type="button" id="archive-sheet-confirm" class="archive-button ${dangerous ? 'archive-button-danger' : 'archive-button-primary'}" data-archive-action="${sheet.kind === 'import' ? 'import-review' : 'confirm'}">${escape(confirm)}${sign('right')}</button></div>`;
  }

  private hideSheet(): void {
    const hadSheet = !!this.sheet;
    this.sheet = null; this.el('archive-sheet-layer').hidden = true; this.el('archive-content').inert = false;
    this.sheetFocusPending = false;
    if (hadSheet) this.focusPending = true;
    if (this.focusPending && !this.busy) this.restoreFocus();
  }

  private restoreFocus(): void {
    if (!this.active || this.busy) return;
    if (this.returnFocus?.isConnected && !this.returnFocus.closest('[hidden],[inert]') && !this.returnFocus.matches(':disabled')) this.returnFocus.focus();
    if (document.activeElement !== this.returnFocus && !this.focusEntry(this.selected)) this.el<HTMLButtonElement>('archive-tab-manual').focus();
    this.returnFocus = null;
    this.focusPending = false;
  }

  private readName(): string | null {
    const input = this.el<HTMLInputElement>('archive-name');
    const name = input.value.trim();
    if (!name) { input.setCustomValidity('Give this checkpoint a name.'); input.reportValidity(); input.focus(); return null; }
    input.setCustomValidity(''); return name;
  }

  private importOptions(selected: string): string {
    const entries = this.model?.entries.filter(entry => entry.kind === 'manual' && entry.canWrite) ?? [];
    const missing = !entries.some(entry => entry.id === selected);
    return (missing ? '<option value="" selected disabled>Choose an archive space</option>' : '') + entries.map(entry =>
      `<option value="${escape(entry.id)}"${entry.id === selected ? ' selected' : ''}>${slotNumber(entry)} · ${escape(entry.status === 'empty' ? 'Empty space' : entry.name)}</option>`).join('');
  }

  private reviewImport(): void {
    if (this.sheet?.kind !== 'import') return;
    const name = this.readName(); if (name === null) return;
    const destination = this.el<HTMLSelectElement>('archive-destination').value;
    const entry = this.model?.entries.find(item => item.id === destination && item.kind === 'manual' && item.canWrite);
    if (!entry) { this.notice('Choose a writable archive space before continuing.', 'error'); return; }
    this.importName = name; this.importSlot = destination;
    this.showSheet({ kind: 'import-confirm', preview: this.sheet.preview, entry: snapshotEntry(entry), name });
  }

  private confirm(): void {
    const sheet = this.sheet;
    if (!sheet || sheet.kind === 'import') return;
    if (sheet.kind === 'save' || sheet.kind === 'rename') {
      const name = this.readName(); if (name === null) return;
      const event: SaveArchiveEvent = sheet.kind === 'save'
        ? { type: 'save', slotId: sheet.entry.id, name, expectedToken: sheet.entry.token, expectedSourceToken: sheet.sourceToken, expectedSelection: sheet.selectionToken }
        : { type: 'rename', entryId: sheet.entry.id, name, expectedToken: sheet.entry.token };
      this.callback(event);
    } else if (sheet.kind === 'import-confirm') this.callback({ type: 'import', slotId: sheet.entry.id, name: sheet.name, expectedToken: sheet.entry.token });
    else if (sheet.kind === 'load') this.callback({ type: 'load', entryId: sheet.entry.id, expectedToken: sheet.entry.token, expectedSelection: sheet.selectionToken });
    else this.callback({ type: sheet.kind, entryId: sheet.entry.id, expectedToken: sheet.entry.token });
  }

  private applyBusy(): void {
    const buttons = this.root.querySelectorAll<HTMLButtonElement>('button');
    for (const button of buttons) {
      if (this.busy) {
        if (!button.disabled) { button.dataset.archiveBusyDisabled = 'true'; button.disabled = true; }
      } else if (button.dataset.archiveBusyDisabled) { delete button.dataset.archiveBusyDisabled; button.disabled = false; }
    }
    for (const field of this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.archive-name-input,.archive-destination')) field.disabled = this.busy;
    if (!this.busy && this.model) {
      this.el<HTMLButtonElement>('archive-keep-current').disabled = !this.model.canSave || !this.model.current;
      for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-archive-action="save"]')) button.disabled = !this.model.canSave || !this.model.current;
    }
  }

  private focusEntry(id: string): boolean {
    const row = [...this.el('archive-list').querySelectorAll<HTMLButtonElement>('[data-archive-action="select"]')].find(button => button.dataset.value === id);
    if (!row || row.disabled) return false;
    row.focus(); return true;
  }

  private keydown(event: KeyboardEvent): void {
    if (!this.active || event.defaultPrevented) return;
    // The game's menu owns Escape / controller Back and calls cancel(). Text entry
    // accepts Enter explicitly; ordinary buttons retain native Enter/Space behavior.
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.id === 'archive-name') {
      event.preventDefault(); event.stopPropagation();
      if (!this.busy) this.handle(this.sheet?.kind === 'import' ? 'import-review' : 'confirm', '');
      return;
    }
    if (event.target instanceof HTMLInputElement && event.target.id === 'archive-name') event.target.setCustomValidity('');
    const tab = (event.target as HTMLElement).closest<HTMLElement>('.archive-tab-group button');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const target = event.key === 'Home' ? 'manual' : event.key === 'End' ? 'recovery' : this.group === 'manual' ? 'recovery' : 'manual';
      this.handle('tab', target); this.el<HTMLButtonElement>(`archive-tab-${target}`).focus(); return;
    }
    if (event.key === 'Tab') {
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
}
