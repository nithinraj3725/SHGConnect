import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Building2,
  UserCheck,
  Bell,
  Phone,
  Save,
  RotateCcw,
  Coins,
} from 'lucide-react';
import { useSHG } from '../context/SHGContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { updateRegistrationCode } from '../services/groupService';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/Modal';

export function SettingsPage() {
  const { settings, resetDemoData } = useSHG();
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const { group, groupError } = useOutletContext();

  const [form, setForm] = useState({
    groupName: settings.groupName,
    shgCode: settings.shgCode,
    formationDate: settings.formationDate,
    meetingDay: settings.meetingDay,
    nextCollectionDate: settings.nextCollectionDate,
    weeklyContributionAmount: String(settings.weeklyContributionAmount),
    defaultInterestRate: String(settings.defaultInterestRate),
    leaderName: settings.leaderName,
    leaderRole: settings.leaderRole,
    phone: settings.phone,
    email: settings.email,
    address: settings.address,
    notifications: { ...settings.notifications },
  });

  useEffect(() => {
    setForm({
      groupName: group?.name || (groupError ? '' : 'Loading group…'),
      shgCode: group?.groupCode || (groupError ? '' : 'Loading…'),
      formationDate: settings.formationDate,
      meetingDay: settings.meetingDay,
      nextCollectionDate: settings.nextCollectionDate,
      weeklyContributionAmount: String(settings.weeklyContributionAmount),
      defaultInterestRate: String(settings.defaultInterestRate),
      leaderName: currentUser?.name || settings.leaderName,
      leaderRole: currentUser?.role === 'admin' ? 'Group Leader · Admin' : 'Member',
      phone: currentUser?.phone || '',
      email: currentUser?.email || '',
      address: settings.address,
      notifications: { ...settings.notifications },
    });
  }, [settings, group, groupError, currentUser]);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [savingRegistrationCode, setSavingRegistrationCode] = useState(false);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleNotifToggle = (key) => {
    setForm((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: !prev.notifications[key],
      },
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    showToast({
      type: 'warning',
      title: 'Settings are not connected',
      message: 'Only the registration code is saved. Other settings remain local preview values.',
    });
  };

  const handleRegistrationCodeSave = async () => {
    setSavingRegistrationCode(true);
    try {
      const updatedGroup = await updateRegistrationCode(form.shgCode);
      setForm((previous) => ({ ...previous, shgCode: updatedGroup.groupCode }));
      showToast({
        type: 'success',
        title: 'Registration Code Updated',
        message: 'Members can now use this code to join the group.',
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could Not Update Registration Code',
        message: error.message || 'Please try again.',
      });
    } finally {
      setSavingRegistrationCode(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#26352F]">
            Settings & Group Configuration
          </h2>
          <p className="mt-1 text-xs text-[#77817A]">
            Review account and group identity. The registration code is saved to the backend; other settings are preview only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-xs font-medium text-[#77817A] hover:bg-[#F6F4ED] hover:text-[#26352F]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Local Preview
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#123D35] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0B2C26]"
          >
            <Save className="h-4 w-4 text-[#C6A66B]" />
            Preview Only (Not Saved)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Group Information */}
        <Card>
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E8E9E3] pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#123D35]/10 text-[#123D35]">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Group Information
              </h3>
              <p className="text-[11px] text-[#77817A]">
                Official self-help group identity and schedule
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {groupError && (
              <p role="alert" className="rounded-xl border border-[#C85C55]/25 bg-[#C85C55]/8 px-3.5 py-2.5 text-xs text-[#C85C55]">
                {groupError}
              </p>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                Group Name
              </label>
              <input
                type="text"
                value={form.groupName}
                readOnly
                className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED] px-3.5 py-2.5 text-sm text-[#26352F] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  SHG Registration Code
                </label>
                <input
                  type="text"
                  value={form.shgCode}
                  onChange={(e) => handleFieldChange('shgCode', e.target.value.toUpperCase())}
                  maxLength={64}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm font-mono text-[#26352F] outline-none focus:border-[#123D35]"
                />
                <button
                  type="button"
                  onClick={handleRegistrationCodeSave}
                  disabled={savingRegistrationCode || !form.shgCode.trim() || form.shgCode === 'Loading…'}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#123D35] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0B2C26] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5 text-[#C6A66B]" />
                  {savingRegistrationCode ? 'Saving...' : 'Save Registration Code'}
                </button>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Formation Date
                </label>
                <input
                  type="date"
                  value={form.formationDate}
                  onChange={(e) => handleFieldChange('formationDate', e.target.value)}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Weekly Meeting Day
                </label>
                <select
                  value={form.meetingDay}
                  onChange={(e) => handleFieldChange('meetingDay', e.target.value)}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
                >
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
                    (day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Next Collection Date
                </label>
                <input
                  type="date"
                  value={form.nextCollectionDate}
                  onChange={(e) => handleFieldChange('nextCollectionDate', e.target.value)}
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Financial Parameters & Weekly Contribution */}
        <Card>
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E8E9E3] pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C6A66B]/15 text-[#9B7B3E]">
              <Coins className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Contribution & Lending Defaults
              </h3>
              <p className="text-[11px] text-[#77817A]">
                Standard weekly savings pledge and default loan interest rate
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Weekly Contribution Amount (₹)
                </label>
                <input
                  type="number"
                  min="50"
                  step="50"
                  value={form.weeklyContributionAmount}
                  onChange={(e) =>
                    handleFieldChange('weeklyContributionAmount', e.target.value)
                  }
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none focus:border-[#123D35]"
                />
                <p className="mt-1 text-[11px] text-[#77817A]">
                  Applied as default for new members and dashboard overview.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Default Loan Interest (% p.a.)
                </label>
                <input
                  type="number"
                  min="0"
                  max="36"
                  step="0.5"
                  value={form.defaultInterestRate}
                  onChange={(e) =>
                    handleFieldChange('defaultInterestRate', e.target.value)
                  }
                  className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] tabular-nums outline-none focus:border-[#123D35]"
                />
                <p className="mt-1 text-[11px] text-[#77817A]">
                  Pre-filled during new loan disbursements.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#E8E9E3] bg-[#F6F4ED]/70 p-3.5 text-xs text-[#77817A]">
              <p className="font-semibold text-[#26352F]">Frontend Preview Mode</p>
              <p className="mt-1 leading-relaxed">
                Group settings and profile updates are not supported by the backend yet. Other editable preferences are local preview state only and are not saved.
              </p>
            </div>
          </div>
        </Card>

        {/* Leader Information & Profile Settings */}
        <Card>
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E8E9E3] pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#32866A]/10 text-[#32866A]">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Leader Information & Profile
              </h3>
              <p className="text-[11px] text-[#77817A]">
                Administrator account details shown across receipts and navigation
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Group Leader Name
                </label>
                <input
                  type="text"
                  value={form.leaderName}
                  readOnly
                  className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED] px-3.5 py-2.5 text-sm text-[#26352F] outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Role Title
                </label>
                <input
                  type="text"
                  value={form.leaderRole}
                  readOnly
                  className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED] px-3.5 py-2.5 text-sm text-[#26352F] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Contact Phone
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77817A]" />
                  <input
                    type="tel"
                    value={form.phone}
                    readOnly
                    className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED] py-2.5 pl-9 pr-3.5 text-sm text-[#26352F] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  readOnly
                  className="w-full rounded-xl border border-[#E8E9E3] bg-[#F6F4ED] px-3.5 py-2.5 text-sm text-[#26352F] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#26352F]">
                Group Office / Meeting Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                className="w-full rounded-xl border border-[#E8E9E3] bg-white px-3.5 py-2.5 text-sm text-[#26352F] outline-none focus:border-[#123D35]"
              />
              <p className="mt-1 text-[11px] text-[#77817A]">
                  Group address is a local preview value.
                </p>
            </div>
          </div>
        </Card>

        {/* Notification Preferences */}
        <Card>
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E8E9E3] pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D49B42]/12 text-[#A77421]">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#26352F]">
                Notification Preferences
              </h3>
              <p className="text-[11px] text-[#77817A]">
                Configure alerts for weekly meetings, loan EMIs, and liquidity
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                key: 'weeklyCollectionReminder',
                title: 'Weekly Collection Reminders',
                desc: 'Notify leader 24 hours before scheduled weekly savings collection.',
              },
              {
                key: 'overdueLoanAlert',
                title: 'Loan EMI & Overdue Alerts',
                desc: 'Highlight members with upcoming or delayed loan installments.',
              },
              {
                key: 'lowPoolThresholdAlert',
                title: 'Low Available Pool Warning',
                desc: 'Alert when available lending pool drops below ₹50,000.',
              },
              {
                key: 'transactionReceipts',
                title: 'Instant Receipt Confirmation',
                desc: 'Generate summary confirmations for every contribution & repayment.',
              },
            ].map((item) => {
              const enabled = Boolean(form.notifications[item.key]);
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#E8E9E3] px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#26352F]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#77817A]">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => handleNotifToggle(item.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      enabled ? 'bg-[#123D35]' : 'bg-[#E6EAE6]'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          setResetConfirmOpen(false);
          resetDemoData();
        }}
        title="Reset Local Preview State"
        message="This only resets temporary frontend preview state. It does not change MongoDB records or backend data."
        confirmLabel="Reset Preview"
        tone="warning"
      />
    </form>
  );
}
