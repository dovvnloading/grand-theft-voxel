import {
  ARCHIVE_MAX_FILE_BYTES, captureArchive, decodeArchive, deleteArchiveSlot, encodeArchive,
  listArchive, readArchiveSlot, readRecoveryArchive, renameArchiveSlot, saveArchiveSlot,
  summarizeArchive, type ArchiveBundle, type ArchiveRecoveryEntry, type ArchiveSlotId,
} from './save-archive';
import { ARCHIVE_PROFILE_PREFIXES, CHAPTER_SAVE_PREFIX, CITY_SAVE_PREFIX, SAVE_PREFIX,
  archiveSelectionNeedsRecovery, campaignPrefix, getArchiveSelectionToken, getPreviousArchivePrefix, type SaveStorage } from './storage';
import { withArchiveLock } from './archive-lock';
import type { WorldDefinition } from './core/types';
import {
  SaveArchiveView, type SaveArchiveEntry, type SaveArchiveEvent, type SaveArchiveViewModel,
} from './ui-save-archive';

/** The engine owns checkpoint capture and actual game construction. The archive
 * can browse, validate, rename and export without starting a simulation. */
export interface ArchiveHost {
  storage(): SaveStorage;
  world: WorldDefinition;
  context(): 'title' | 'pause' | 'standalone';
  sourcePrefix(): string;
  saveReason(): string | null;
  prepareCheckpoint(): void;
  prepareSwitch(): void;
  load(bundle: ArchiveBundle, expectedSelection: string | null): void | Promise<void>;
  close(): void;
}

const manualSlot = (id: string): id is ArchiveSlotId => /^slot-[1-8]$/.test(id);
const archiveSlot = (id: string): id is ArchiveSlotId =>
  manualSlot(id) || id === 'before-load' || id === 'before-new';
interface RecoveryRecord extends Omit<ArchiveRecoveryEntry, 'id'> {
  id: string;
  source: 'current' | 'previous' | 'unselected';
}
const selectionRecoveryNotice = 'Continue cannot be identified because its selection record is missing or damaged. Open Recovery and export the unselected campaigns before changing browser storage. Those records are available for export; no campaign has been selected automatically.';
const message = (error: unknown): string => {
  if (error instanceof Error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'))
    return 'Browser storage is full. Export a record, delete an archive you no longer need, then retry. Keep the current game open.';
  if (error instanceof Error && error.name === 'SecurityError')
    return 'This browser is blocking save storage. Allow storage for this game, then refresh the archive. Keep the current game open.';
  return error instanceof Error ? error.message : 'The archive is unavailable. Keep this session open and try again.';
};

function downloadFile(raw: string, name: string): void {
  const filename = name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 64) || 'campaign';
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'rising-tides-' + filename + '.json';
  document.body.append(anchor);
  try { anchor.click(); } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export class ArchiveController {
  readonly view: SaveArchiveView;
  private visible = false;
  private operation = false;
  private generation = 0;
  private selectionToken: string | null = null;
  private imported: { bundle: ArchiveBundle; fileName: string } | null = null;
  private entries: SaveArchiveEntry[] = [];
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly abort = new AbortController();

  constructor(root: HTMLElement, private readonly host: ArchiveHost) {
    const panel = root.matches('#save-archive-screen') ? root : root.querySelector<HTMLElement>('#save-archive-screen')!;
    this.view = new SaveArchiveView(panel, event => { void this.handle(event); });
    window.addEventListener('storage', event => {
      if (!this.visible || event.key && !event.key.startsWith('low-water:')) return;
      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => {
        if (!this.visible || this.operation) return;
        this.refresh();
        this.view.notice('Save records changed in another tab. Review the updated selection before continuing.', 'info');
      }, 80);
    }, { signal: this.abort.signal });
  }

  open(): void {
    this.visible = true;
    this.imported = null;
    this.generation++;
    this.view.open();
    this.refresh();
    this.view.pending(this.operation);
  }

  close(): void {
    this.visible = false;
    this.imported = null;
    this.generation++;
    this.view.close();
  }

  /** Escape / controller Back dismisses an inner decision before the folio. */
  cancel(): boolean { return this.view.cancel(); }

  get busy(): boolean { return this.operation; }

  private recoveryRecords(): RecoveryRecord[] {
    const storage = this.host.storage();
    if (archiveSelectionNeedsRecovery(storage)) {
      // Inspect only the fixed namespaces this game owns. A broken selection
      // must not hide the originals, or guess which campaign the player meant.
      const sources = [
        ...ARCHIVE_PROFILE_PREFIXES.map((prefix, index) => ({ prefix, id: 'bank-' + (index + 1), label: 'Unselected campaign ' + (index + 1) })),
        { prefix: SAVE_PREFIX, id: 'legacy-main', label: 'Original campaign' },
        { prefix: CITY_SAVE_PREFIX, id: 'legacy-city', label: 'Legacy city shift' },
        { prefix: CHAPTER_SAVE_PREFIX, id: 'legacy-chapter', label: 'Legacy chapter' },
      ];
      return sources.flatMap(source => readRecoveryArchive(storage, this.host.world, source.prefix)
        .filter(record => record.status !== 'empty').map(record => ({
          ...record, id: source.id + '-' + record.id, source: 'unselected' as const,
          name: source.label + ' · ' + (record.generation === 0 ? 'checkpoint' : 'recovery ' + record.generation),
        })));
    }
    const prefix = this.host.sourcePrefix();
    const records: RecoveryRecord[] = readRecoveryArchive(storage, this.host.world, prefix).map(record => ({
      ...record, source: 'current', name: record.generation === 0 ? 'Current Continue' : 'Recovery ' + record.generation,
    }));
    const previous = getPreviousArchivePrefix(storage);
    if (!previous || previous === campaignPrefix(prefix)) return records;
    return [...records, ...readRecoveryArchive(storage, this.host.world, previous).map(record => ({
      ...record, id: 'previous-' + record.id, source: 'previous' as const,
      name: 'Previous campaign · ' + (record.generation === 0 ? 'Continue' : 'recovery ' + record.generation),
    }))];
  }

  refresh(): void {
    let current: SaveArchiveViewModel['current'] = null;
    let currentToken: string | null = null;
    let storageError: string | null = null;
    let saveReason: string | undefined;
    this.entries = [];
    try {
      const storage = this.host.storage();
      this.selectionToken = getArchiveSelectionToken(storage);
      const needsRecovery = archiveSelectionNeedsRecovery(storage);
      const archives = listArchive(storage, this.host.world);
      const recovery = this.recoveryRecords();
      this.entries = [
        ...archives.map(entry => ({
          ...entry,
          kind: (manualSlot(entry.id) ? 'manual' : 'safety') as SaveArchiveEntry['kind'],
          canLoad: entry.status === 'ready', canExport: entry.status !== 'empty',
          canWrite: manualSlot(entry.id) && entry.status !== 'corrupt',
          canRename: manualSlot(entry.id) && entry.status === 'ready',
          canDelete: entry.status !== 'empty',
        })),
        ...recovery.map(entry => ({
          ...entry,
          kind: (entry.generation === 0 && entry.source === 'current' ? 'continue' : 'recovery') as SaveArchiveEntry['kind'],
          canLoad: entry.status === 'ready' && entry.source !== 'unselected', canExport: entry.status !== 'empty',
          note: entry.source === 'unselected' ? 'The current campaign cannot be identified. Export this record for safekeeping; its original data stays on this device.'
            : entry.source === 'previous' ? 'Retained from the previously selected campaign. Export a copy to keep it beyond future campaign changes.'
              : entry.generation === 0 ? 'The latest saved checkpoint. Automatic saves update this record.'
                : 'An earlier automatic checkpoint. Loading creates a separate Continue.',
        })),
      ];
      const currentRecord = recovery.find(entry => entry.source === 'current' && entry.status === 'ready');
      current = currentRecord?.summary ?? null;
      currentToken = currentRecord?.token ?? null;
      if (needsRecovery) storageError = selectionRecoveryNotice;
      saveReason = storageError ?? this.host.saveReason() ?? undefined;
      if (!current && !saveReason) saveReason = 'Start a campaign or import a save file to create your first record.';
    } catch (error) {
      storageError = message(error);
      saveReason = storageError;
      // Archive slots remain useful if the current Continue pointer is damaged.
      try {
        this.entries = listArchive(this.host.storage(), this.host.world).map(entry => ({
          ...entry, kind: manualSlot(entry.id) ? 'manual' : 'safety',
          canLoad: entry.status === 'ready', canExport: entry.status !== 'empty',
          canWrite: manualSlot(entry.id) && entry.status !== 'corrupt',
          canRename: manualSlot(entry.id) && entry.status === 'ready', canDelete: entry.status !== 'empty',
        }));
      } catch { /* The storage error above is already visible. */ }
    }
    const model: SaveArchiveViewModel = {
      entries: this.entries, current, currentToken, selectionToken: this.selectionToken, canSave: !!current && currentToken !== null && !saveReason,
      saveReason, storageError, context: this.host.context(),
      importPreview: this.imported ? {
        fileName: this.imported.fileName, name: this.imported.bundle.name,
        summary: summarizeArchive(this.imported.bundle, this.host.world),
      } : null,
    };
    this.view.render(model);
  }

  private sameSelection(storage: SaveStorage, expectedSelection: string | null): void {
    if (getArchiveSelectionToken(storage) !== expectedSelection)
      throw new Error('Continue changed after this confirmation opened. Cancel and review the current checkpoint before trying again.');
  }

  private assertEntry(id: string, token: string | null): SaveArchiveEntry {
    const storage = this.host.storage();
    const records = archiveSlot(id) ? listArchive(storage, this.host.world)
      : this.recoveryRecords();
    const entry = records.find(record => record.id === id);
    if (!entry || entry.token !== token)
      throw new Error('This record changed after you selected it. Refresh and select it again.');
    return this.entries.find(record => record.id === id) ?? {
      ...entry, name: 'Recovery checkpoint', kind: 'recovery',
    };
  }

  private bundleFor(id: string, token: string | null): ArchiveBundle {
    this.assertEntry(id, token);
    const storage = this.host.storage();
    if (archiveSlot(id)) return readArchiveSlot(storage, this.host.world, id, token);
    const entry = this.recoveryRecords()
      .find(record => record.id === id && record.token === token);
    if (!entry?.bundle) throw new Error('This checkpoint cannot be loaded. Export its original data or choose a valid recovery record.');
    return entry.bundle;
  }

  /** Called before either a load or a new campaign. The safety record is a
   * separate atomic archive; a failed write stops the switch. */
  preserveCurrent(id: 'before-load' | 'before-new'): string | null {
    const storage = this.host.storage();
    const selected = getArchiveSelectionToken(storage);
    this.host.prepareSwitch();
    if (getArchiveSelectionToken(storage) !== selected)
      throw new Error('Continue changed in another tab. Refresh before changing campaigns.');
    let prefix: string;
    try { prefix = this.host.sourcePrefix(); }
    catch {
      // A damaged selector is preserved verbatim by activation, which only
      // chooses an empty bank. It must not prevent importing a healthy record.
      return selected;
    }
    const recovery = readRecoveryArchive(storage, this.host.world, prefix);
    if (!recovery.some(record => record.status === 'ready')) {
      // Activation preserves the old namespace, including unreadable bytes.
      // A damaged Continue must not prevent recovery from a known-good archive.
      return selected;
    }
    const current = captureArchive(storage, this.host.world, prefix,
      id === 'before-load' ? 'Before last load' : 'Before new game');
    const safety = listArchive(storage, this.host.world).find(record => record.id === id)!;
    if (safety.status === 'corrupt')
      throw new Error('The ' + safety.name + ' safety record is unreadable. Export or delete that record in Campaign Archive, then retry.');
    saveArchiveSlot(storage, this.host.world, id, current, safety.token);
    return selected;
  }

  private async handle(event: SaveArchiveEvent): Promise<void> {
    if (event.type === 'close') {
      if (this.operation) return;
      this.close(); this.host.close(); return;
    }
    if (event.type === 'cancel-import') { this.imported = null; this.refresh(); return; }
    if (event.type === 'refresh') { if (!this.operation) this.refresh(); return; }
    if (this.operation) return;
    this.operation = true;
    this.view.pending(true);
    const session = this.generation;
    try {
      const perform = async () => {
      if (!this.visible || session !== this.generation) return;
      const storage = this.host.storage();
      if (event.type === 'import-file') {
        if (event.file.size === 0 || event.file.size > ARCHIVE_MAX_FILE_BYTES)
          throw new Error('Choose a nonempty Rising Tides campaign file smaller than ' +
            Math.floor(ARCHIVE_MAX_FILE_BYTES / 1_000_000) + ' MB.');
        const raw = await event.file.text();
        if (!this.visible || session !== this.generation) return;
        const bundle = decodeArchive(raw, this.host.world);
        this.imported = { bundle, fileName: event.file.name.slice(0, 160) };
        this.refresh();
        this.view.notice('File checked. Choose an archive slot and review the import before saving. Continue has not changed.', 'info');
      } else if (event.type === 'save') {
        if (!manualSlot(event.slotId)) throw new Error('Choose one of the eight named archive slots.');
        this.sameSelection(storage, event.expectedSelection);
        const reason = this.host.saveReason();
        if (reason) throw new Error(reason);
        this.assertEntry(event.slotId, event.expectedToken);
        this.host.prepareCheckpoint();
        this.sameSelection(storage, event.expectedSelection);
        const bundle = captureArchive(storage, this.host.world, this.host.sourcePrefix(), event.name);
        const source = bundle.activeMode === 'free-roam' ? bundle.freeRoam : bundle.campaign;
        if (source !== event.expectedSourceToken)
          throw new Error('The current checkpoint changed after this preview opened. Cancel and review its updated details before keeping it.');
        saveArchiveSlot(storage, this.host.world, event.slotId, bundle, event.expectedToken);
        this.refresh(); this.view.select(event.slotId);
        this.view.notice('Checkpoint archived. Automatic saves will not replace this record.', 'success');
      } else if (event.type === 'import') {
        if (!manualSlot(event.slotId) || !this.imported) throw new Error('Choose a file and an archive slot first.');
        this.assertEntry(event.slotId, event.expectedToken);
        const bundle = { ...this.imported.bundle, name: event.name };
        saveArchiveSlot(storage, this.host.world, event.slotId, bundle, event.expectedToken);
        this.imported = null;
        this.refresh(); this.view.select(event.slotId);
        this.view.notice('Campaign imported into the archive. Load it when you are ready; Continue is unchanged.', 'success');
      } else if (event.type === 'load') {
        this.sameSelection(storage, event.expectedSelection);
        const entry = this.assertEntry(event.entryId, event.expectedToken);
        if (!entry.canLoad) throw new Error('This record is available for export only. Keep a copy before recovering the campaign selection.');
        // Resolve and validate the target before replacing a reserved safety row.
        const bundle = this.bundleFor(event.entryId, event.expectedToken);
        const expectedSelection = this.preserveCurrent('before-load');
        await this.host.load(bundle, expectedSelection);
        this.close();
      } else if (event.type === 'rename') {
        if (!manualSlot(event.entryId)) throw new Error('Only named archive slots can be renamed.');
        renameArchiveSlot(storage, this.host.world, event.entryId, event.name, event.expectedToken);
        this.refresh(); this.view.select(event.entryId);
        this.view.notice('Archive name updated.', 'success');
      } else if (event.type === 'delete') {
        if (!archiveSlot(event.entryId)) throw new Error('Automatic recovery records are managed by the game.');
        deleteArchiveSlot(storage, event.entryId, event.expectedToken);
        this.refresh(); this.view.select(event.entryId);
        this.view.notice('Archive record deleted. Continue has not changed.', 'success');
      } else if (event.type === 'export') {
        const entry = this.assertEntry(event.entryId, event.expectedToken);
        if (!event.expectedToken) throw new Error('This slot is empty.');
        if (entry.status === 'corrupt') {
          downloadFile(event.expectedToken, 'unreadable-' + event.entryId);
          this.view.notice('Original unreadable data downloaded for safekeeping. It has not been repaired or removed.', 'info');
        } else {
          downloadFile(encodeArchive(this.bundleFor(event.entryId, event.expectedToken)), entry.name);
          this.view.notice('Campaign file downloaded. Keep a copy outside this browser to protect your progress.', 'success');
        }
      }
      };
      if (event.type === 'import-file' || event.type === 'export') await perform();
      else await withArchiveLock(perform);
    } catch (error) {
      if (session === this.generation) {
        this.refresh();
        this.view.notice(message(error), 'error');
      }
    } finally {
      this.operation = false;
      this.view.pending(false);
    }
  }

  dispose(): void {
    this.generation++;
    this.abort.abort();
    clearTimeout(this.refreshTimer);
    this.view.dispose();
  }
}
