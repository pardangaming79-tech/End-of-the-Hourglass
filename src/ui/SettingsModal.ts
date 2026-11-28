import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import {
  exportSaveCode,
  importSaveCode,
  loadSave,
  resetSave,
  saveProgress,
} from '../save/saveManager';

/**
 * Opens an HTML overlay modal for Settings: Export Save Code (with Copy),
 * Import Save Code (with checksum validation & inline error), and Reset Data
 * with two-step confirmation.
 */
export function openSettingsModal(scene: Phaser.Scene): void {
  const existing = document.getElementById('settings-modal-overlay');
  if (existing) {
    existing.remove();
  }

  const overlay = document.createElement('div');
  overlay.id = 'settings-modal-overlay';
  overlay.className = 'settings-overlay';

  const currentSave = loadSave();
  const exportedCode = exportSaveCode(currentSave);

  overlay.innerHTML = `
    <div class="settings-card" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="settings-header">
        <h2 id="settings-title">Pengaturan &amp; Save Data</h2>
        <button type="button" class="settings-close-btn" id="settings-close-x" aria-label="Tutup">✕</button>
      </div>

      <div class="settings-section">
        <label class="settings-label" for="export-code-box">Export Save Code</label>
        <div class="settings-row">
          <textarea id="export-code-box" class="settings-textarea" readonly rows="2"></textarea>
          <button type="button" class="settings-btn primary" id="copy-save-btn">Salin</button>
        </div>
        <div class="settings-hint" id="copy-feedback"></div>
      </div>

      <div class="settings-section">
        <label class="settings-label" for="import-code-box">Import Save Code</label>
        <textarea id="import-code-box" class="settings-textarea" rows="2" placeholder="Tempel Save Code (EOTH1....) di sini"></textarea>
        <div class="settings-row space-between">
          <span class="settings-error" id="import-error"></span>
          <button type="button" class="settings-btn success" id="import-save-btn">Import</button>
        </div>
      </div>

      <div class="settings-section reset-section">
        <div class="settings-row space-between" id="reset-initial-row">
          <span class="settings-label">Reset Data Progres</span>
          <button type="button" class="settings-btn danger" id="reset-ask-btn">Reset Data</button>
        </div>
        <div class="settings-confirm hidden" id="reset-confirm-row">
          <span class="settings-warning-text">Yakin hapus semua progres? Tindakan ini tidak bisa dibatalkan.</span>
          <div class="settings-row">
            <button type="button" class="settings-btn danger" id="reset-confirm-btn">Ya, Reset</button>
            <button type="button" class="settings-btn neutral" id="reset-cancel-btn">Batal</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const exportBox = overlay.querySelector<HTMLTextAreaElement>('#export-code-box')!;
  const copyBtn = overlay.querySelector<HTMLButtonElement>('#copy-save-btn')!;
  const copyFeedback = overlay.querySelector<HTMLDivElement>('#copy-feedback')!;
  const importBox = overlay.querySelector<HTMLTextAreaElement>('#import-code-box')!;
  const importBtn = overlay.querySelector<HTMLButtonElement>('#import-save-btn')!;
  const importError = overlay.querySelector<HTMLSpanElement>('#import-error')!;
  const resetAskBtn = overlay.querySelector<HTMLButtonElement>('#reset-ask-btn')!;
  const resetInitialRow = overlay.querySelector<HTMLDivElement>('#reset-initial-row')!;
  const resetConfirmRow = overlay.querySelector<HTMLDivElement>('#reset-confirm-row')!;
  const resetConfirmBtn = overlay.querySelector<HTMLButtonElement>('#reset-confirm-btn')!;
  const resetCancelBtn = overlay.querySelector<HTMLButtonElement>('#reset-cancel-btn')!;
  const closeX = overlay.querySelector<HTMLButtonElement>('#settings-close-x')!;

  exportBox.value = exportedCode;

  const closeModal = () => {
    overlay.remove();
  };

  closeX.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  copyBtn.addEventListener('click', async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportBox.value);
      } else {
        exportBox.select();
        document.execCommand('copy');
      }
      copyFeedback.textContent = 'Save Code berhasil disalin!';
    } catch {
      exportBox.select();
      copyFeedback.textContent = 'Pilih dan salin kode secara manual.';
    }
  });

  importBtn.addEventListener('click', () => {
    importError.textContent = '';
    const raw = importBox.value.trim();
    if (!raw) {
      importError.textContent = 'Tempel Save Code terlebih dahulu.';
      return;
    }
    try {
      const imported = importSaveCode(raw);
      saveProgress(imported);
      closeModal();
      scene.scene.start(SceneKey.Lobby);
    } catch (err) {
      importError.textContent =
        err instanceof Error ? err.message : 'Save Code tidak valid.';
    }
  });

  resetAskBtn.addEventListener('click', () => {
    resetInitialRow.classList.add('hidden');
    resetConfirmRow.classList.remove('hidden');
  });

  resetCancelBtn.addEventListener('click', () => {
    resetConfirmRow.classList.add('hidden');
    resetInitialRow.classList.remove('hidden');
  });

  resetConfirmBtn.addEventListener('click', () => {
    resetSave();
    closeModal();
    scene.scene.start(SceneKey.Lobby);
  });
}
