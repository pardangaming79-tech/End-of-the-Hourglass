import Phaser from 'phaser';
import { SceneKey } from '../core/constants';
import { addPlayerExp, getRequiredExpForLevel } from '../core/powerCalculator';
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

      <div class="settings-section admin-section">
        <div class="settings-row space-between">
          <span class="settings-label admin-title">Panel Admin — Tambah Currency</span>
          <span class="admin-badge">ADMIN</span>
        </div>

        <div class="admin-currency-grid">
          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name gold">Koin (Gold)</span>
              <span class="admin-val" id="admin-gold-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="gold" data-amount="1000">+1K</button>
              <button type="button" class="settings-btn admin-quick" data-currency="gold" data-amount="10000">+10K</button>
              <input type="number" class="admin-input" id="admin-gold-input" min="1" value="5000" aria-label="Jumlah Koin" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="gold">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name gem">Gem</span>
              <span class="admin-val" id="admin-gem-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="gem" data-amount="100">+100</button>
              <button type="button" class="settings-btn admin-quick" data-currency="gem" data-amount="1000">+1K</button>
              <input type="number" class="admin-input" id="admin-gem-input" min="1" value="500" aria-label="Jumlah Gem" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="gem">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name ticket">Tiket</span>
              <span class="admin-val" id="admin-ticket-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="ticket" data-amount="10">+10</button>
              <button type="button" class="settings-btn admin-quick" data-currency="ticket" data-amount="100">+100</button>
              <input type="number" class="admin-input" id="admin-ticket-input" min="1" value="50" aria-label="Jumlah Tiket" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="ticket">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name exp">EXP Player</span>
              <span class="admin-val" id="admin-exp-val">Lv.1 (0/100)</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="exp" data-amount="100">+100</button>
              <button type="button" class="settings-btn admin-quick" data-currency="exp" data-amount="500">+500</button>
              <input type="number" class="admin-input" id="admin-exp-input" min="1" value="100" aria-label="Jumlah EXP" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="exp">Tambah</button>
            </div>
          </div>
        </div>
        <div class="settings-hint" id="admin-feedback"></div>
      </div>

      <div class="settings-section">
        <label class="settings-label" for="export-code-box">Export Save Code</label>
        <div class="settings-row">
          <textarea id="export-code-box" class="settings-textarea" readonly rows="2"></textarea>
          <button type="button" class="settings-btn primary" id="copy-save-btn">Salin</button>
        </div>
        <div class="settings-hint" id="copy-feedback"></div>
      </div>

      <div class="settings-section admin-section">
        <div class="settings-row space-between">
          <span class="settings-label admin-title">Panel Admin — Tambah Currency</span>
          <span class="admin-badge">ADMIN</span>
        </div>

        <div class="admin-currency-grid">
          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name gold">Koin (Gold)</span>
              <span class="admin-val" id="admin-gold-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="gold" data-amount="1000">+1K</button>
              <button type="button" class="settings-btn admin-quick" data-currency="gold" data-amount="10000">+10K</button>
              <input type="number" class="admin-input" id="admin-gold-input" min="1" value="5000" aria-label="Jumlah Koin" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="gold">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name gem">Gem</span>
              <span class="admin-val" id="admin-gem-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="gem" data-amount="100">+100</button>
              <button type="button" class="settings-btn admin-quick" data-currency="gem" data-amount="1000">+1K</button>
              <input type="number" class="admin-input" id="admin-gem-input" min="1" value="500" aria-label="Jumlah Gem" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="gem">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name ticket">Tiket</span>
              <span class="admin-val" id="admin-ticket-val">0</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="ticket" data-amount="10">+10</button>
              <button type="button" class="settings-btn admin-quick" data-currency="ticket" data-amount="100">+100</button>
              <input type="number" class="admin-input" id="admin-ticket-input" min="1" value="50" aria-label="Jumlah Tiket" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="ticket">Tambah</button>
            </div>
          </div>

          <div class="admin-currency-row">
            <div class="admin-currency-info">
              <span class="admin-name exp">EXP Player</span>
              <span class="admin-val" id="admin-exp-val">Lv.1 (0/100)</span>
            </div>
            <div class="admin-actions">
              <button type="button" class="settings-btn admin-quick" data-currency="exp" data-amount="100">+100</button>
              <button type="button" class="settings-btn admin-quick" data-currency="exp" data-amount="500">+500</button>
              <input type="number" class="admin-input" id="admin-exp-input" min="1" value="100" aria-label="Jumlah EXP" />
              <button type="button" class="settings-btn primary admin-add-btn" data-currency="exp">Tambah</button>
            </div>
          </div>
        </div>
        <div class="settings-hint" id="admin-feedback"></div>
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

  const adminGoldVal = overlay.querySelector<HTMLSpanElement>('#admin-gold-val')!;
  const adminGemVal = overlay.querySelector<HTMLSpanElement>('#admin-gem-val')!;
  const adminTicketVal = overlay.querySelector<HTMLSpanElement>('#admin-ticket-val')!;
  const adminExpVal = overlay.querySelector<HTMLSpanElement>('#admin-exp-val')!;
  const adminFeedback = overlay.querySelector<HTMLDivElement>('#admin-feedback')!;

  const syncAdminDisplay = (save = loadSave()) => {
    adminGoldVal.textContent = save.currencies.gold.toLocaleString('id-ID');
    adminGemVal.textContent = save.currencies.gem.toLocaleString('id-ID');
    adminTicketVal.textContent = save.currencies.gachaTicket.toLocaleString('id-ID');
    adminExpVal.textContent = `Lv.${save.playerLevel} (${save.playerExp}/${getRequiredExpForLevel(save.playerLevel)})`;
    exportBox.value = exportSaveCode(save);
  };
  syncAdminDisplay(currentSave);

  const addCurrency = (currency: 'gold' | 'gem' | 'ticket' | 'exp', amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) {
      adminFeedback.textContent = 'Masukkan jumlah lebih dari 0.';
      adminFeedback.style.color = '#f87171';
      return;
    }
    const cleanAmount = Math.floor(amount);
    const latest = loadSave();

    if (currency === 'exp') {
      const expRes = addPlayerExp(latest, cleanAmount);
      const saved = saveProgress(expRes.save);
      syncAdminDisplay(saved);
      adminFeedback.style.color = '#34d399';
      adminFeedback.textContent =
        expRes.levelsGained > 0
          ? `+${cleanAmount} EXP → Naik ke Lv.${expRes.newLevel}! (+${expRes.rewardsEarned.gold.toLocaleString('id-ID')} Gold, +${expRes.rewardsEarned.gem.toLocaleString('id-ID')} Gem)`
          : `+${cleanAmount.toLocaleString('id-ID')} EXP Player ditambahkan!`;
      scene.scene.restart();
      return;
    }

    const nextCurrencies = { ...latest.currencies };
    let label = 'Koin';
    if (currency === 'gold') {
      nextCurrencies.gold += cleanAmount;
      label = 'Koin';
    } else if (currency === 'gem') {
      nextCurrencies.gem += cleanAmount;
      label = 'Gem';
    } else {
      nextCurrencies.gachaTicket += cleanAmount;
      label = 'Tiket';
    }
    const saved = saveProgress({ ...latest, currencies: nextCurrencies });
    syncAdminDisplay(saved);
    adminFeedback.style.color = '#34d399';
    adminFeedback.textContent = `+${cleanAmount.toLocaleString('id-ID')} ${label} berhasil ditambahkan!`;
    scene.scene.restart();
  };

  overlay.querySelectorAll<HTMLButtonElement>('.admin-quick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const currency = btn.dataset.currency as 'gold' | 'gem' | 'ticket' | 'exp';
      const amount = Number(btn.dataset.amount ?? '0');
      addCurrency(currency, amount);
    });
  });

  overlay.querySelectorAll<HTMLButtonElement>('.admin-add-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const currency = btn.dataset.currency as 'gold' | 'gem' | 'ticket' | 'exp';
      const input = overlay.querySelector<HTMLInputElement>(`#admin-${currency}-input`);
      const amount = Number(input?.value ?? '0');
      addCurrency(currency, amount);
    });
  });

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
