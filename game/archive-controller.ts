import {
  ARCHIVE_HEADROOM_KEY, ARCHIVE_MAX_FILE_BYTES, captureArchive, decodeArchive, deleteArchiveSlot, deleteSetAsideRecord, encodeArchive,
  readArchiveEntry, listArchive, readArchiveSlot, readRecoveryArchive, renameArchiveSlot, saveArchiveSlot,
  summarizeArchive, type ArchiveBundle, type ArchiveRecoveryEntry, type ArchiveSlotId,
} from './save-archive';
import { ARCHIVE_PROFILE_PREFIXES, CHAPTER_SAVE_PREFIX, CITY_SAVE_PREFIX, SAVE_PREFIX, UNREADABLE_PREFIX,
  archiveSelectionNeedsRecovery, campaignPrefix, getArchiveSelectionToken, getPreviousArchivePrefix, isQuotaError,
  storageKeys, type SaveStorage } from './storage';
import { withArchiveLock } from './archive-lock';
import type { WorldDefinition } from './core/types';
import {
  SaveArchiveView, type SaveArchiveEntry, type SaveArchiveEvent, type SaveArchiveViewModel,
} from './ui-save-archive';

/** The engine owns checkpoint capture and actual game construction. The save screen
 * can browse, validate, rename and export without starting a simulation. */
export interface ArchiveHost {
  storage(): SaveStorage;
  world: WorldDefinition;
  context(): 'title' | 'pause' | 'standalone';
  sourcePrefix(): string;
  saveReason(): string | null;
  prepareCheckpoint(): void;
  prepareSwitch(): void;
  /** Copy a saved game into a fresh campaign bank and make it Continue. */
  load(bundle: ArchiveBundle, expectedSelection: string | null): void | Promise<void>;
  /** Make a game already kept whole on this device Continue again, in place. */
  resume(prefix: string, expectedSelection: string | null): void | Promise<void>;
  close(): void;
}

const manualSlot = (id: string): id is ArchiveSlotId => /^slot-[1-8]$/.test(id);
const archiveSlot = (id: string): id is ArchiveSlotId =>
  manualSlot(id) || id === 'before-load' || id === 'before-new';
const slotLabel = (id: string): string => manualSlot(id) ? 'Slot ' + id.slice(5) : 'this save';
interface RecoveryRecord extends Omit<ArchiveRecoveryEntry, 'id'> {
  id: string;
  source: 'current' | 'previous' | 'retained' | 'unselected' | 'set-aside';
  /** Campaign bank this record is the latest save of; loading selects that bank in place. */
  resume?: string;
}
const selectionRecoveryNotice = 'Continue has lost track of which game is current. Choose a game under Backups and select Load to make it your Continue game. Nothing has been removed.';
const recoveryNote = (entry: RecoveryRecord): string =>
  entry.source === 'set-aside' ? 'Autosave set this aside because it could not be read. Export it for support, or delete it to free space.'
    : entry.source === 'unselected' ? entry.resume ? 'Load makes this your Continue game again. Nothing is copied or removed.' : 'Export this save to keep a copy.'
      : entry.source === 'retained' ? 'An older game still on this device. Your next load or new game may reuse its space, so export it if you want to keep it.'
        : entry.source === 'previous' ? 'The game you were playing before your last load or new game.'
          : entry.generation === 0 ? 'Updated automatically as you play.' : 'An earlier autosave of your current game.';

/** Player-facing text for a failed save operation. */
export const archiveErrorMessage = (error: unknown): string => {
  if (isQuotaError(error))
    return 'Browser storage is full. Export any saves you want to keep, delete ones you no longer need, then try again. Your game is still open.';
  if (error instanceof Error && error.name === 'SecurityError')
    return 'This browser is blocking save storage. Allow site storage for this game, then try again.';
  return error instanceof Error ? error.message : 'Saving is unavailable right now. Keep the game open and try again.';
};

function downloadFile(raw: string, name: string): void {
  const filename = name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 64) || 'save';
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
      // Settings and the free-space probe are not saves; another tab's autosave or load is.
      if (!this.visible || event.key && (!event.key.startsWith('low-water:') || event.key.startsWith('low-water:settings')
        || event.key === ARCHIVE_HEADROOM_KEY)) return;
      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => {
        if (!this.visible || this.operation) return;
        this.refresh();
        this.view.notice('Your saves changed in another tab. The list is up to date.', 'info');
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

  /** Escape / controller Back dismisses an inner dialog before the screen. */
  cancel(): boolean { return this.view.cancel(); }

  get busy(): boolean { return this.operation; }

  /** Unreadable checkpoints autosave set aside, so the game's "preserved" promise is reachable. */
  private setAside(storage: SaveStorage): RecoveryRecord[] {
    return (storageKeys(storage, UNREADABLE_PREFIX) ?? []).sort().slice(0, 24).map((key, index): RecoveryRecord => ({
      id: 'set-aside:' + key.slice(UNREADABLE_PREFIX.length), generation: 0, name: 'Unreadable autosave ' + (index + 1),
      status: 'corrupt', token: storage.getItem(key), source: 'set-aside',
      error: 'This autosave could not be read. Its original data is unchanged.',
    }));
  }

  private recoveryRecords(): RecoveryRecord[] {
    const storage = this.host.storage(), world = this.host.world;
    const bank = (prefix: string, id: string, label: string, source: RecoveryRecord['source']): RecoveryRecord[] => {
      const records = readRecoveryArchive(storage, world, prefix).filter(record => record.status !== 'empty')
        .map((record): RecoveryRecord => ({ ...record, id: id + record.id, source,
          name: label + (record.generation === 0 ? '' : ' · earlier save ' + record.generation) }));
      // That game is already kept whole: Load selects it in place instead of copying it over another bank.
      const latest = records.find(record => record.status === 'ready');
      if (latest) latest.resume = prefix;
      return records;
    };
    if (archiveSelectionNeedsRecovery(storage)) {
      // Inspect only the fixed namespaces this game owns, and never guess which game was meant.
      const sources = [
        ...ARCHIVE_PROFILE_PREFIXES.map((prefix, index) => ({ prefix, id: 'bank-' + (index + 1) + '-', label: 'Game ' + (index + 1) })),
        { prefix: SAVE_PREFIX, id: 'legacy-main-', label: 'Original game' },
        { prefix: CITY_SAVE_PREFIX, id: 'legacy-city-', label: 'Older city game' },
        { prefix: CHAPTER_SAVE_PREFIX, id: 'legacy-chapter-', label: 'Older chapter game' },
      ];
      return [...sources.flatMap(source => bank(source.prefix, source.id, source.label, 'unselected')), ...this.setAside(storage)];
    }
    const prefix = this.host.sourcePrefix(), current = campaignPrefix(prefix);
    const records = readRecoveryArchive(storage, world, prefix).filter(record => record.generation === 0 || record.status !== 'empty')
      .map((record): RecoveryRecord => ({ ...record, source: 'current',
        name: record.generation === 0 ? 'Autosave' : 'Earlier autosave ' + record.generation }));
    // Loading the autosave reloads the current game from its last checkpoint.
    const autosave = records.find(record => record.generation === 0 && record.status === 'ready');
    if (autosave) autosave.resume = current;
    const previous = getPreviousArchivePrefix(storage);
    if (previous && previous !== current) records.push(...bank(previous, 'previous-', 'Previous game', 'previous'));
    ARCHIVE_PROFILE_PREFIXES.forEach((other, index) => {
      if (other !== current && other !== previous) records.push(...bank(other, 'retained-' + (index + 1) + '-', 'Older game', 'retained'));
    });
    return [...records, ...this.setAside(storage)];
  }

  refresh(): void {
    let current: SaveArchiveViewModel['current'] = null;
    let currentToken: string | null = null;
    let storageError: string | null = null;
    let saveReason: string | undefined;
    const slots = (storage: SaveStorage) => listArchive(storage, this.host.world).map((entry): SaveArchiveEntry => ({
      ...entry, kind: manualSlot(entry.id) ? 'manual' : 'safety',
      canLoad: entry.status === 'ready', canExport: entry.status !== 'empty',
      canWrite: manualSlot(entry.id) && entry.status !== 'corrupt',
      canRename: manualSlot(entry.id) && entry.status === 'ready', canDelete: entry.status !== 'empty',
    }));
    this.entries = [];
    try {
      const storage = this.host.storage();
      this.selectionToken = getArchiveSelectionToken(storage);
      const needsRecovery = archiveSelectionNeedsRecovery(storage);
      const recovery = this.recoveryRecords();
      this.entries = [
        ...slots(storage),
        ...recovery.map((entry): SaveArchiveEntry => ({
          ...entry,
          kind: entry.generation === 0 && entry.source === 'current' ? 'continue' : 'recovery',
          canLoad: entry.status === 'ready' && (entry.source === 'current' || entry.source === 'previous' || !!entry.resume),
          canExport: entry.status !== 'empty', canDelete: entry.source === 'set-aside', note: recoveryNote(entry),
        })),
      ];
      const currentRecord = recovery.find(entry => entry.source === 'current' && entry.status === 'ready');
      current = currentRecord?.summary ?? null;
      currentToken = currentRecord?.token ?? null;
      if (needsRecovery) storageError = selectionRecoveryNotice;
      saveReason = storageError ?? this.host.saveReason() ?? undefined;
      if (!current && !saveReason) saveReason = 'Start or continue a game to save it.';
    } catch (error) {
      storageError = archiveErrorMessage(error);
      saveReason = storageError;
      // Saved slots stay usable when the Continue pointer is damaged.
      try { this.entries = slots(this.host.storage()); } catch { /* The storage error above is already visible. */ }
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
      throw new Error('Your current game changed while this was open. Close this message and try again.');
  }

  /** The record as stored now; refuses one that changed since the player chose it. */
  private freshRecord(id: string, token: string | null): RecoveryRecord | SaveArchiveEntry {
    const entry = archiveSlot(id) ? { ...readArchiveEntry(this.host.storage(), this.host.world, id), kind: (manualSlot(id) ? 'manual' : 'safety') as SaveArchiveEntry['kind'] }
      : this.recoveryRecords().find(record => record.id === id);
    if (!entry || entry.token !== token)
      throw new Error('This save changed after you selected it. The list has been refreshed; select it again.');
    return entry;
  }

  private assertEntry(id: string, token: string | null): SaveArchiveEntry {
    const entry = this.freshRecord(id, token);
    return this.entries.find(record => record.id === id) ?? { ...entry, kind: 'recovery' };
  }

  private bundleFor(id: string, token: string | null): ArchiveBundle {
    const entry = this.freshRecord(id, token);
    if (archiveSlot(id)) return readArchiveSlot(this.host.storage(), this.host.world, id, token);
    const bundle = (entry as RecoveryRecord).bundle;
    if (!bundle) throw new Error('This save cannot be loaded. Export it, or choose another save.');
    return bundle;
  }

  /** Called before a load or a new game. The backup is a separate atomic record;
   * a failed write stops the switch. */
  preserveCurrent(id: 'before-load' | 'before-new'): string | null {
    const storage = this.host.storage();
    const selected = getArchiveSelectionToken(storage);
    this.host.prepareSwitch();
    if (getArchiveSelectionToken(storage) !== selected)
      throw new Error('Your current game changed in another tab. Refresh before switching games.');
    let prefix: string;
    try { prefix = this.host.sourcePrefix(); }
    catch {
      // A damaged selector keeps every bank; activation only uses an empty one.
      return selected;
    }
    const recovery = readRecoveryArchive(storage, this.host.world, prefix);
    // Activation preserves the old namespace, including unreadable bytes.
    if (!recovery.some(record => record.status === 'ready')) return selected;
    const current = captureArchive(storage, this.host.world, prefix,
      id === 'before-load' ? 'Before last load' : 'Before new game');
    const backup = readArchiveEntry(storage, this.host.world, id);
    if (backup.status === 'corrupt')
      throw new Error('An older backup can’t be read, so it can’t be replaced safely. Export or delete it under Backups, then try again.');
    saveArchiveSlot(storage, this.host.world, id, current, backup.token);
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
            throw new Error('Choose a save file exported from this game, smaller than ' +
              Math.floor(ARCHIVE_MAX_FILE_BYTES / 1_000_000) + ' MB.');
          const raw = await event.file.text();
          if (!this.visible || session !== this.generation) return;
          const bundle = decodeArchive(raw, this.host.world);
          this.imported = { bundle, fileName: event.file.name.slice(0, 160) };
          this.refresh();
        } else if (event.type === 'save') {
          if (!manualSlot(event.slotId)) throw new Error('Choose one of the eight save slots.');
          this.sameSelection(storage, event.expectedSelection);
          const reason = this.host.saveReason();
          if (reason) throw new Error(reason);
          this.assertEntry(event.slotId, event.expectedToken);
          this.host.prepareCheckpoint();
          this.sameSelection(storage, event.expectedSelection);
          const bundle = captureArchive(storage, this.host.world, this.host.sourcePrefix(), event.name);
          const source = bundle.activeMode === 'free-roam' ? bundle.freeRoam : bundle.campaign;
          if (source !== event.expectedSourceToken)
            throw new Error('Your game autosaved while this was open. Try saving again.');
          saveArchiveSlot(storage, this.host.world, event.slotId, bundle, event.expectedToken);
          this.refresh(); this.view.select(event.slotId);
          this.view.notice('Saved to ' + slotLabel(event.slotId) + '.', 'success');
        } else if (event.type === 'import') {
          if (!manualSlot(event.slotId) || !this.imported) throw new Error('Choose a save file and a slot first.');
          this.assertEntry(event.slotId, event.expectedToken);
          saveArchiveSlot(storage, this.host.world, event.slotId, { ...this.imported.bundle, name: event.name }, event.expectedToken);
          this.imported = null;
          this.refresh(); this.view.select(event.slotId);
          this.view.notice('Imported into ' + slotLabel(event.slotId) + '. Load it whenever you are ready.', 'success');
        } else if (event.type === 'load') {
          this.sameSelection(storage, event.expectedSelection);
          const entry = this.assertEntry(event.entryId, event.expectedToken);
          if (!entry.canLoad) throw new Error('This save can be exported but not loaded.');
          const record = archiveSlot(event.entryId) ? undefined
            : this.recoveryRecords().find(candidate => candidate.id === event.entryId && candidate.token === event.expectedToken);
          if (record?.resume) {
            // Reloading the autosave needs no backup of itself; any other kept game becomes Continue in place.
            const expectedSelection = record.source === 'current' ? event.expectedSelection : this.preserveCurrent('before-load');
            await this.host.resume(record.resume, expectedSelection);
          } else {
            // Resolve and validate the target before replacing the backup.
            const bundle = this.bundleFor(event.entryId, event.expectedToken);
            const expectedSelection = this.preserveCurrent('before-load');
            await this.host.load(bundle, expectedSelection);
          }
          this.close();
        } else if (event.type === 'rename') {
          if (!manualSlot(event.entryId)) throw new Error('Only saves in slots 1–8 can be renamed.');
          renameArchiveSlot(storage, this.host.world, event.entryId, event.name, event.expectedToken);
          this.refresh(); this.view.select(event.entryId);
          this.view.notice('Renamed.', 'success');
        } else if (event.type === 'delete') {
          if (event.entryId.startsWith('set-aside:')) {
            this.assertEntry(event.entryId, event.expectedToken);
            deleteSetAsideRecord(storage, UNREADABLE_PREFIX + event.entryId.slice('set-aside:'.length), event.expectedToken);
          } else if (archiveSlot(event.entryId)) deleteArchiveSlot(storage, event.entryId, event.expectedToken);
          else throw new Error('Autosaves are managed by the game.');
          this.refresh(); this.view.select(event.entryId);
          this.view.notice('Deleted. Your current game has not changed.', 'success');
        } else if (event.type === 'export') {
          const entry = this.assertEntry(event.entryId, event.expectedToken);
          if (!event.expectedToken) throw new Error('This slot is empty.');
          if (entry.status === 'corrupt') {
            downloadFile(event.expectedToken, 'unreadable-' + event.entryId);
            this.view.notice('The unreadable save was downloaded exactly as stored. Nothing was changed.', 'info');
          } else {
            downloadFile(encodeArchive(this.bundleFor(event.entryId, event.expectedToken)), entry.name);
            this.view.notice('Save file downloaded. Keep it somewhere safe as a backup.', 'success');
          }
        }
      };
      if (event.type === 'import-file' || event.type === 'export') await perform();
      else await withArchiveLock(perform);
    } catch (error) {
      if (session === this.generation) {
        this.refresh();
        this.view.notice(archiveErrorMessage(error), 'error');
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
