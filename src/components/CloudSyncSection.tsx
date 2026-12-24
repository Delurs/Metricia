import { useState } from 'react';
import { Cloud, CloudOff, LogOut, Mail, RefreshCw } from 'lucide-react';
import {
  isSupabaseEnvConfigured,
  loadSupabaseConfig,
  saveSupabaseConfig,
  type SupabaseStoredConfig,
} from '../lib/storage';
import { resetSupabaseClientCache, sendMagicLink, signInWithGoogle, signOutCloud } from '../lib/supabase';

interface CloudSyncSectionProps {
  userEmail: string | null;
  syncing: boolean;
  lastSyncedLabel: string | null;
  onSyncNow: () => void;
  onConfigChanged: () => void;
  onNotify: (msg: string) => void;
}

export function CloudSyncSection({
  userEmail,
  syncing,
  lastSyncedLabel,
  onSyncNow,
  onConfigChanged,
  onNotify,
}: CloudSyncSectionProps) {
  const envConfigured = isSupabaseEnvConfigured();
  const initialCfg = loadSupabaseConfig();

  const [urlInput, setUrlInput] = useState(initialCfg?.url ?? '');
  const [anonInput, setAnonInput] = useState(initialCfg?.anonKey ?? '');
  const [emailInput, setEmailInput] = useState('');
  const [sendingLink, setSendingLink] = useState(false);

  const isConfigured = Boolean(initialCfg?.url && initialCfg?.anonKey);

  function handleSaveConfig() {
    if (!urlInput.trim() || !anonInput.trim()) {
      onNotify('Enter both Supabase Project URL and Anon Key');
      return;
    }
    const cfg: SupabaseStoredConfig = {
      url: urlInput.trim().replace(/\/+$/, ''),
      anonKey: anonInput.trim(),
    };
    saveSupabaseConfig(cfg);
    resetSupabaseClientCache();
    onConfigChanged();
    onNotify('Supabase connection saved ✓');
  }

  function handleDisconnectConfig() {
    saveSupabaseConfig(null);
    resetSupabaseClientCache();
    setUrlInput('');
    setAnonInput('');
    onConfigChanged();
    onNotify('Disconnected Supabase config');
  }

  async function handleMagicLink() {
    if (!emailInput.trim() || !emailInput.includes('@')) {
      onNotify('Enter a valid email address first');
      return;
    }
    setSendingLink(true);
    try {
      await sendMagicLink(emailInput);
      onNotify('Check your email for the Metricia sign-in link ✓');
      setEmailInput('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send sign-in link');
    } finally {
      setSendingLink(false);
    }
  }

  async function handleGoogleLogin() {
    try {
      await signInWithGoogle();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Google sign-in not enabled in Supabase');
    }
  }

  async function handleSignOut() {
    try {
      await signOutCloud();
      onNotify('Signed out — local logs remain on this device');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to sign out');
    }
  }

  return (
    <div
      className="surface-subcard space-y-2.5 rounded-2xl p-4"
      style={{ borderColor: userEmail ? 'var(--emerald-border)' : 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {userEmail ? (
            <Cloud className="h-4 w-4" style={{ color: 'var(--emerald)' }} />
          ) : (
            <CloudOff className="h-4 w-4" style={{ color: 'var(--muted)' }} />
          )}
          <span className="text-xs font-extrabold sm:text-sm" style={{ color: 'var(--text)' }}>
            Mobile ↔ Desktop Cloud Sync
          </span>
          {userEmail && (
            <span
              className="rounded-full px-2 py-0.5 text-[10.5px] font-bold"
              style={{ backgroundColor: 'var(--emerald-soft)', color: 'var(--emerald-text)' }}
            >
              Synced
            </span>
          )}
        </div>

        {lastSyncedLabel && userEmail && (
          <span className="text-[10.5px]" style={{ color: 'var(--muted)' }}>
            {lastSyncedLabel}
          </span>
        )}
      </div>

      {!isConfigured && !envConfigured ? (
        <div className="space-y-2">
          <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            Connect a free <strong>Supabase</strong> project to sync logs, waist check-ins, profile &amp; saved foods
            across phone and laptop.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Project URL (https://xxx.supabase.co)"
              className="metricia-input font-mono-num text-[11px]"
              style={{ minHeight: '36px' }}
            />
            <input
              type="password"
              value={anonInput}
              onChange={(e) => setAnonInput(e.target.value)}
              placeholder="Public anon key..."
              className="metricia-input font-mono-num text-[11px]"
              style={{ minHeight: '36px' }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveConfig}
              className="metricia-cta-btn cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-extrabold"
            >
              Save Supabase Connection
            </button>
          </div>
        </div>
      ) : userEmail ? (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
          <p className="min-w-0 truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
            Signed in as <strong style={{ color: 'var(--text)' }}>{userEmail}</strong>
          </p>
          <div className="flex items-center gap-2 sm:gap-1.5">
            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncing}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-bold sm:flex-initial sm:py-1.5"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                color: 'var(--emerald-text)',
                border: '1px solid var(--emerald-border)',
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11.5px] font-semibold sm:px-2.5 sm:py-1.5"
              style={{
                backgroundColor: 'var(--input)',
                color: 'var(--muted)',
                border: '1px solid var(--border)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            Sign in once on each device to merge and sync your logs automatically (existing local data is preserved).
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleMagicLink();
                }
              }}
              placeholder="you@email.com"
              className="metricia-input min-w-0 flex-1 text-xs"
              style={{ minHeight: '40px' }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleMagicLink()}
                disabled={sendingLink}
                className="metricia-cta-btn flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-extrabold sm:flex-initial sm:py-2"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{sendingLink ? 'Sending...' : 'Email Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                className="shrink-0 cursor-pointer rounded-xl px-3.5 py-2.5 text-xs font-bold sm:px-3 sm:py-2"
                style={{
                  backgroundColor: 'var(--input)',
                  color: 'var(--text)',
                  border: '1px solid var(--border)',
                }}
              >
                Google
              </button>
            </div>
          </div>
          {!envConfigured && (
            <button
              type="button"
              onClick={handleDisconnectConfig}
              className="cursor-pointer text-[10.5px] font-semibold hover:underline"
              style={{ color: 'var(--muted)' }}
            >
              Change Supabase project
            </button>
          )}
        </div>
      )}
    </div>
  );
}
