import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Save, Upload } from 'lucide-react';
import { getSupabaseClient } from '../../lib/supabase';
import { uploadStaffPhoto } from '../../services/staffService';
import type { StaffLanguage, StaffMember } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';
import { Modal } from '../ui/Modal';
import { Input, Select } from '../ui/Input';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

export function SelfProfileModal({
  open,
  onClose,
  staffRecord,
}: {
  open: boolean;
  onClose: () => void;
  staffRecord: StaffMember | null;
}) {
  const queryClient = useQueryClient();
  const { profile, refreshProfile } = useAuth();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [language, setLanguage] = useState<StaffLanguage>('English');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(staffRecord?.full_name || profile?.full_name || '');
      setPhone(staffRecord?.phone || profile?.phone || '');
      setLanguage(staffRecord?.language_preference || 'English');
      setPhotoFile(null);
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [open, staffRecord, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) {
        pushToast({
          kind: 'error',
          title: 'Password too short',
          description: 'New password must be at least 6 characters.',
        });
        return;
      }
      if (newPassword !== confirmPassword) {
        pushToast({
          kind: 'error',
          title: 'Passwords do not match',
        });
        return;
      }
    }

    setSaving(true);
    try {
      const sb = getSupabaseClient();

      // 1. Update safe profile fields (name, phone)
      const { error: profErr } = await sb
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        })
        .eq('id', profile.id);
      if (profErr) throw profErr;

      // 2. Update safe staff_members fields + photo (salary/rates/role are locked by DB trigger)
      if (staffRecord) {
        let nextPhotoPath = staffRecord.photo_path;
        if (photoFile) {
          nextPhotoPath = await uploadStaffPhoto(staffRecord.id, photoFile);
        }
        const { error: staffErr } = await sb
          .from('staff_members')
          .update({
            full_name: fullName.trim(),
            phone: phone.trim() || staffRecord.phone,
            language_preference: language,
            photo_path: nextPhotoPath,
          })
          .eq('id', staffRecord.id);
        if (staffErr) throw staffErr;
      }

      // 3. Optionally change login password
      if (newPassword) {
        const { error: pwErr } = await sb.auth.updateUser({ password: newPassword });
        if (pwErr) throw pwErr;
      }

      await Promise.all([
        refreshProfile(),
        queryClient.invalidateQueries({ queryKey: ['staff_members'] }),
      ]);
      pushToast({
        kind: 'success',
        title: newPassword ? 'Profile & password updated' : 'Profile updated',
      });
      onClose();
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not update profile',
        description:
          err instanceof Error
            ? err.message
            : 'Run migration 0019_staff_provisioning_and_self_profile.sql in Supabase first.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit My Profile & Password"
      subtitle="Update your name, phone, photo, language, or login password."
    >
      <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Salary, daily rate, Deksha rate, and role are locked and can only be modified by the Owner.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Phone Number"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            label="Business Login Email"
            disabled
            value={profile?.email ?? ''}
          />
          {staffRecord && (
            <Select
              label="Preferred Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as StaffLanguage)}
            >
              <option value="English">English</option>
              <option value="Telugu">Telugu</option>
            </Select>
          )}
        </div>

        {staffRecord && (
          <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-medium cursor-pointer hover:bg-[var(--bg-subtle)]/50 w-full">
            <Upload className="h-4 w-4 text-amber-700 dark:text-amber-400" />
            <span className="truncate">
              {photoFile ? photoFile.name : 'Upload / Change Profile Photo'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}

        <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Change Password (Optional)
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="New Password"
              type="password"
              placeholder="Leave blank to keep current"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
