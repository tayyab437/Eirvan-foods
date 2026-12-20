import React, { useState, useEffect } from 'react';
import {
  StoreSettings,
  PrivateStoreSettings,
  SettingsMigrationReport,
  SettingsMigrationStatus,
} from '../../types';
import { INITIAL_PRIVATE_SETTINGS } from '../../data/mockData';
import { AUTHORITATIVE_CONTACT } from '../../utils/storeSettings';
import { ShieldCheck } from 'lucide-react';

interface AdminSettingsTabProps {
  settings: StoreSettings;
  privateSettings: PrivateStoreSettings | null;
  settingsMigrationStatus: SettingsMigrationStatus | null;
  onUpdateSettings: (settings: StoreSettings) => Promise<void>;
  onUpdatePrivateSettings: (settings: PrivateStoreSettings) => Promise<void>;
  onMigrateLegacySettings: (opts: { dryRun: boolean; confirm?: boolean }) => Promise<SettingsMigrationReport>;
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  settings,
  privateSettings,
  settingsMigrationStatus,
  onUpdateSettings,
  onUpdatePrivateSettings,
  onMigrateLegacySettings,
}) => {
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [privateForm, setPrivateForm] = useState<PrivateStoreSettings>(
    privateSettings || INITIAL_PRIVATE_SETTINGS
  );
  const [savingPrivate, setSavingPrivate] = useState(false);
  const [privateFeedback, setPrivateFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [migratingSettings, setMigratingSettings] = useState(false);
  const [migrationReport, setMigrationReport] = useState<SettingsMigrationReport | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (privateSettings) {
      setPrivateForm(privateSettings);
    }
  }, [privateSettings]);

  return (
    <div className="py-4 max-w-3xl space-y-6">
      {/* 1. Public Settings */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSavingSettings(true);
          setSettingsFeedback(null);
          try {
            await onUpdateSettings(settingsForm);
            setSettingsFeedback({
              type: 'success',
              text: 'Public storefront settings saved cleanly to public_settings/main.',
            });
          } catch (err) {
            setSettingsFeedback({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save public settings.',
            });
          } finally {
            setSavingSettings(false);
          }
        }}
        className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DBCD] pb-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#0F354D]">
              Public Storefront &amp; Checkout Settings
            </h2>
            <p className="text-[11px] text-[#526372]">
              Stored in <code className="font-mono">public_settings/main</code> — strictly public display &amp; customer remittance fields.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {savingSettings ? 'Saving...' : 'Save Public Settings'}
          </button>
        </div>

        {settingsFeedback && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              settingsFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {settingsFeedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pub-store-name" className="text-xs font-bold text-[#15222E] block mb-1">
              Store Name
            </label>
            <input
              id="pub-store-name"
              type="text"
              required
              value={settingsForm.storeName}
              onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
            />
          </div>
          <div>
            <label htmlFor="pub-tagline" className="text-xs font-bold text-[#15222E] block mb-1">
              Store Tagline
            </label>
            <input
              id="pub-tagline"
              type="text"
              value={settingsForm.tagline}
              onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pub-phone" className="text-xs font-bold text-[#15222E] block mb-1">
              Public Helpline Phone
            </label>
            <input
              id="pub-phone"
              type="text"
              required
              placeholder={AUTHORITATIVE_CONTACT.phone}
              value={settingsForm.contactPhone}
              onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="pub-wa" className="text-xs font-bold text-[#15222E] block mb-1">
              Public WhatsApp Hotline
            </label>
            <input
              id="pub-wa"
              type="text"
              required
              placeholder={AUTHORITATIVE_CONTACT.whatsapp}
              value={settingsForm.whatsappNumber}
              onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pub-email" className="text-xs font-bold text-[#15222E] block mb-1">
              Public Support Email
            </label>
            <input
              id="pub-email"
              type="email"
              required
              placeholder={AUTHORITATIVE_CONTACT.email}
              value={settingsForm.contactEmail}
              onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
            />
          </div>
          <div>
            <label htmlFor="pub-free-ship" className="text-xs font-bold text-[#15222E] block mb-1">
              Free Shipping Threshold (PKR)
            </label>
            <input
              id="pub-free-ship"
              type="number"
              min={0}
              value={settingsForm.freeShippingThreshold}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="pub-ship-rate" className="text-xs font-bold text-[#15222E] block mb-1">
              Standard Shipping Rate (PKR)
            </label>
            <input
              id="pub-ship-rate"
              type="number"
              min={0}
              value={settingsForm.standardShippingRate}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, standardShippingRate: Number(e.target.value) })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
        </div>

        <div className="border-t border-[#E3DBCD] pt-4 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#0F354D]">
              Public Checkout Bank Deposit Instructions (Shown to Customers)
            </p>
            <p className="text-[11px] text-[#526372] mt-0.5">
              Changes here save to <code className="font-mono">public_settings/main</code> and sync automatically to Checkout and Payment Policy dialogs.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bank-name" className="text-[11px] font-bold text-[#15222E] block mb-1">
                Bank Name
              </label>
              <input
                id="bank-name"
                type="text"
                value={settingsForm.bankDetails.bankName}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    bankDetails: { ...settingsForm.bankDetails, bankName: e.target.value },
                  })
                }
                className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
              />
            </div>
            <div>
              <label htmlFor="bank-title" className="text-[11px] font-bold text-[#15222E] block mb-1">
                Account Title
              </label>
              <input
                id="bank-title"
                type="text"
                value={settingsForm.bankDetails.accountTitle}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    bankDetails: { ...settingsForm.bankDetails, accountTitle: e.target.value },
                  })
                }
                className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
              />
            </div>
            <div>
              <label htmlFor="bank-acc" className="text-[11px] font-bold text-[#15222E] block mb-1">
                Account Number
              </label>
              <input
                id="bank-acc"
                type="text"
                value={settingsForm.bankDetails.accountNumber}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    bankDetails: { ...settingsForm.bankDetails, accountNumber: e.target.value },
                  })
                }
                className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="bank-iban" className="text-[11px] font-bold text-[#15222E] block mb-1">
                IBAN
              </label>
              <input
                id="bank-iban"
                type="text"
                value={settingsForm.bankDetails.iban}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    bankDetails: { ...settingsForm.bankDetails, iban: e.target.value },
                  })
                }
                className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="pub-announce" className="text-xs font-bold text-[#15222E] block mb-1">
            Top Announcement Bar Message
          </label>
          <input
            id="pub-announce"
            type="text"
            value={settingsForm.announcementBarMessage}
            onChange={(e) =>
              setSettingsForm({ ...settingsForm, announcementBarMessage: e.target.value })
            }
            className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-2 text-xs">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.codEnabled}
              onChange={(e) => setSettingsForm({ ...settingsForm, codEnabled: e.target.checked })}
              className="rounded text-[#0F354D]"
            />
            <span className="font-semibold text-[#15222E]">Enable Cash on Delivery (COD)</span>
          </label>

          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settingsForm.onlinePaymentEnabled)}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, onlinePaymentEnabled: e.target.checked })
              }
              className="rounded text-[#0F354D]"
            />
            <span className="font-semibold text-[#15222E]">
              Enable Online Card / Wallet / Raast Checkout (Safepay)
            </span>
          </label>

          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.announcementActive}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, announcementActive: e.target.checked })
              }
              className="rounded text-[#0F354D]"
            />
            <span className="font-semibold text-[#15222E]">Show Top Announcement Bar</span>
          </label>
        </div>
      </form>

      {/* 2. Private Operational Settings */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSavingPrivate(true);
          setPrivateFeedback(null);
          try {
            await onUpdatePrivateSettings(privateForm);
            setPrivateFeedback({
              type: 'success',
              text: 'Private operational settings saved strictly to private_settings/main.',
            });
          } catch (err) {
            setPrivateFeedback({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save private settings.',
            });
          } finally {
            setSavingPrivate(false);
          }
        }}
        className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DBCD] pb-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#0F354D] flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-[#8A6123]" />
              <span>Private Operational &amp; Internal Settings</span>
            </h2>
            <p className="text-[11px] text-[#526372]">
              Stored in <code className="font-mono">private_settings/main</code> — restricted to staff accounts.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingPrivate}
            className="px-4 py-2 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {savingPrivate ? 'Saving...' : 'Save Private Settings'}
          </button>
        </div>

        {privateFeedback && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              privateFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {privateFeedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="priv-email" className="text-xs font-bold text-[#15222E] block mb-1">
              Internal Alert Email (Private)
            </label>
            <input
              id="priv-email"
              type="email"
              value={privateForm.internalNotificationEmail}
              onChange={(e) =>
                setPrivateForm({ ...privateForm, internalNotificationEmail: e.target.value })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
            />
          </div>
          <div>
            <label htmlFor="priv-phone" className="text-xs font-bold text-[#15222E] block mb-1">
              Internal Dispatch Phone (Private)
            </label>
            <input
              id="priv-phone"
              type="text"
              value={privateForm.internalOpsPhone}
              onChange={(e) =>
                setPrivateForm({ ...privateForm, internalOpsPhone: e.target.value })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="priv-stock" className="text-xs font-bold text-[#15222E] block mb-1">
              Low Stock Alert Threshold
            </label>
            <input
              id="priv-stock"
              type="number"
              min={0}
              value={privateForm.lowStockAlertThreshold}
              onChange={(e) =>
                setPrivateForm({ ...privateForm, lowStockAlertThreshold: Number(e.target.value) })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="priv-tax" className="text-xs font-bold text-[#15222E] block mb-1">
              Internal Tax / NTN Reference
            </label>
            <input
              id="priv-tax"
              type="text"
              value={privateForm.taxRegistrationNumber}
              onChange={(e) =>
                setPrivateForm({ ...privateForm, taxRegistrationNumber: e.target.value })
              }
              className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="priv-notes" className="text-xs font-bold text-[#15222E] block mb-1">
            Internal Finance &amp; Settlement Notes
          </label>
          <textarea
            id="priv-notes"
            rows={2}
            value={privateForm.financeSettlementNotes}
            onChange={(e) =>
              setPrivateForm({ ...privateForm, financeSettlementNotes: e.target.value })
            }
            className="w-full text-xs p-2.5 rounded-xl border border-[#E3DBCD] bg-[#FAF7F1]"
          />
        </div>

        <label className="flex items-center space-x-2 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={privateForm.maintenanceMode}
            onChange={(e) =>
              setPrivateForm({ ...privateForm, maintenanceMode: e.target.checked })
            }
            className="rounded text-[#0F354D]"
          />
          <span className="font-semibold text-[#15222E]">Internal Operations Maintenance Flag</span>
        </label>
      </form>

      {/* 3. Non-Destructive Legacy Split Migration */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-4">
        <div className="border-b border-[#E3DBCD] pb-3">
          <h2 className="font-serif text-lg font-bold text-[#0F354D]">
            Legacy <code className="font-mono text-sm">settings/main</code> Split Verification &amp; Migration
          </h2>
          <p className="text-xs text-[#526372] mt-1">
            Non-destructive migration: preserves <code className="font-mono">settings/main</code> verbatim and never overwrites existing fields.
          </p>
        </div>

        {settingsMigrationStatus && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#FAF7F1] border border-[#E3DBCD]">
              <span className="text-[10px] uppercase text-[#526372] block">public_settings/main</span>
              <span className="font-bold text-[#0F354D]">
                {settingsMigrationStatus.hasPublicSettings ? 'Initialized' : 'Not yet created'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F1] border border-[#E3DBCD]">
              <span className="text-[10px] uppercase text-[#526372] block">private_settings/main</span>
              <span className="font-bold text-[#0F354D]">
                {settingsMigrationStatus.hasPrivateSettings ? 'Initialized' : 'Not yet created'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F1] border border-[#E3DBCD]">
              <span className="text-[10px] uppercase text-[#526372] block">Legacy settings/main</span>
              <span className="font-bold text-[#0F354D]">
                {settingsMigrationStatus.hasLegacySettings ? 'Present (preserved)' : 'None found'}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={migratingSettings}
            onClick={async () => {
              setMigratingSettings(true);
              setMigrationError(null);
              try {
                const report = await onMigrateLegacySettings({ dryRun: true });
                setMigrationReport(report);
              } catch (err) {
                setMigrationError(err instanceof Error ? err.message : 'Dry-run verification failed.');
              } finally {
                setMigratingSettings(false);
              }
            }}
            className="px-4 py-2 bg-[#FAF7F1] hover:bg-[#F1ECE2] text-[#0F354D] border border-[#E3DBCD] text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            {migratingSettings ? 'Checking...' : 'Verify Split Plan (Dry Run)'}
          </button>

          <button
            type="button"
            disabled={migratingSettings}
            onClick={async () => {
              setMigratingSettings(true);
              setMigrationError(null);
              try {
                const report = await onMigrateLegacySettings({ dryRun: false, confirm: true });
                setMigrationReport(report);
              } catch (err) {
                setMigrationError(err instanceof Error ? err.message : 'Migration failed.');
              } finally {
                setMigratingSettings(false);
              }
            }}
            className="px-4 py-2 bg-[#8A6123] hover:bg-[#73501C] text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
          >
            Execute Non-Destructive Split Migration
          </button>
        </div>

        {migrationError && (
          <div className="p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs">
            {migrationError}
          </div>
        )}

        {migrationReport && (
          <pre className="p-3 rounded-xl bg-[#0A2536] text-[#FAF7F1] text-[11px] font-mono overflow-x-auto">
            {JSON.stringify(migrationReport, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
};
