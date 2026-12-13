import { useState } from 'react';
import { Check, Cloud, KeyRound, Palette, Server, Shield, Smartphone, Sparkles, Trash2 } from 'lucide-react';
import { ThemePreviewCards } from '@/components/ThemePreviewCards';
import { useTheme } from '@/components/ThemeProvider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/hooks/useAuth';
import { useAiModels, useBackendHealth } from '@/hooks/useHardwareData';
import { firebaseClient } from '@/services/firebaseClient';
import { useAppStore } from '@/stores/useAppStore';
import { useChatStore } from '@/stores/useChatStore';
import { AccentColor } from '@/types/hardware';
import { isMobileLoopbackTarget } from '@/utils/device';

const ACCENTS: Array<{ id: AccentColor; label: string; swatch: string }> = [
  { id: 'theme', label: 'Theme Default', swatch: 'bg-primary' },
  { id: 'violet', label: 'Obsidian Violet', swatch: 'bg-violet-500' },
  { id: 'blue', label: 'Platinum Cobalt', swatch: 'bg-blue-600' },
  { id: 'indigo', label: 'Indigo', swatch: 'bg-indigo-500' },
  { id: 'cyan', label: 'Cyan', swatch: 'bg-cyan-500' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-500' },
];

export default function SettingsPage() {
  const {
    mode,
    setMode,
    liveApiUrl,
    setLiveApiUrl,
    localApiKey,
    setLocalApiKey,
    selectedModel,
    setSelectedModel,
    animationsEnabled,
    setAnimationsEnabled,
    reducedMotion,
    setReducedMotion,
    cloudSyncEnabled,
    setCloudSyncEnabled,
    privacyExcludeSensitive,
    setPrivacyExcludeSensitive,
  } = useAppStore();

  const { theme, setTheme, accentColor, setAccentColor } = useTheme();

  const { conversations, clearAllConversations, setConversations } = useChatStore();
  const { user, firebaseReady, setAuthModalOpen, logout } = useAuth();
  const healthQuery = useBackendHealth();
  const modelsQuery = useAiModels();

  const [urlDraft, setUrlDraft] = useState(liveApiUrl);
  const [keyDraft, setKeyDraft] = useState(localApiKey);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const saveConnection = () => {
    setLiveApiUrl(urlDraft);
    setLocalApiKey(keyDraft);
    setSavedMsg('Connection settings updated.');
    setTimeout(() => setSavedMsg(null), 2000);
    healthQuery.refetch();
    modelsQuery.refetch();
  };

  const handleSyncNow = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSyncStatus('Syncing preferences & chat history...');
    try {
      await firebaseClient.syncPreferences(user.uid, {
        theme,
        accentColor,
        animationsEnabled,
        reducedMotion,
        cloudSyncEnabled,
      });
      for (const conv of conversations.slice(0, 10)) {
        await firebaseClient.syncConversation(user.uid, conv);
      }
      setSyncStatus('Cloud sync completed.');
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : 'Sync failed.');
    }
  };

  const handlePullCloudChats = async () => {
    if (!user) return;
    setSyncStatus('Loading conversations from Firestore...');
    try {
      const loaded = await firebaseClient.loadConversations(user.uid);
      if (loaded.length > 0) {
        setConversations(loaded);
      }
      setSyncStatus(`Loaded ${loaded.length} conversation(s) from Firestore.`);
    } catch (err) {
      setSyncStatus(err instanceof Error ? err.message : 'Load failed.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-3 sm:space-y-6 sm:p-5 lg:p-6">
      <div>
        <h1 className="heading-page font-semibold tracking-tight">Settings</h1>
        <p className="text-xs text-muted-foreground">
          Configure appearance, local backend pairing, Ollama models, privacy, and optional cloud sync
        </p>
      </div>

      {/* Appearance & Motion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            Appearance &amp; Theme
          </CardTitle>
          <CardDescription>
            Choose between Obsidian Black (Dark Mode) and Pearl Platinum (Light Mode) with instant
            zero-flicker switching
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 text-xs">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium text-foreground">Theme Preset</div>
                <div className="text-muted-foreground">
                  Click a dashboard preview card to switch themes immediately
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Follow OS</span>
                <Switch
                  checked={theme === 'system'}
                  onCheckedChange={(checked) => setTheme(checked ? 'system' : 'dark')}
                />
              </div>
            </div>

            <ThemePreviewCards />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div>
              <div className="font-medium">Accent Color</div>
              <div className="text-muted-foreground">
                Theme Default automatically pairs #8B5CF6 with Obsidian Black and #2563EB with Pearl
                Platinum
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAccentColor(acc.id)}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 transition-colors ${
                    accentColor === acc.id
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border text-muted-foreground hover:bg-hoverSurface hover:text-foreground'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${acc.swatch}`} />
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Interface Animations</div>
              <div className="text-muted-foreground">Smooth GPU-friendly spring transitions</div>
            </div>
            <Switch checked={animationsEnabled} onCheckedChange={setAnimationsEnabled} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Reduced Motion</div>
              <div className="text-muted-foreground">Disable non-essential UI motion</div>
            </div>
            <Switch checked={reducedMotion} onCheckedChange={setReducedMotion} />
          </div>
        </CardContent>
      </Card>

      {/* Local Backend & Ollama */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-4 w-4 text-primary" />
            Backend Connection & Ollama Model
          </CardTitle>
          <CardDescription>
            Connect to your locally running NestJS hardware engine and choose a tool-calling Qwen model
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Operating Mode</div>
              <div className="text-muted-foreground">
                Live Mode inspects your actual Linux machine; Demo Mode uses simulated fixtures
              </div>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant={mode === 'live' ? 'default' : 'outline'}
                onClick={() => setMode('live')}
              >
                Live Mode
              </Button>
              <Button
                size="sm"
                variant={mode === 'demo' ? 'default' : 'outline'}
                onClick={() => setMode('demo')}
              >
                Demo Mode
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Local Backend URL</label>
              <Input
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="http://127.0.0.1:3001"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Local Pairing Key (Optional)</label>
              <Input
                type="password"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="Matches LOCAL_API_KEY in backend .env"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" onClick={saveConnection}>
              Save & Test Connection
            </Button>
            {savedMsg && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {savedMsg}
              </span>
            )}
            {mode === 'live' && (
              <Badge variant={healthQuery.isSuccess ? 'success' : 'destructive'}>
                {healthQuery.isSuccess ? 'Backend Reachable' : 'Backend Offline'}
              </Badge>
            )}
          </div>

          {isMobileLoopbackTarget(liveApiUrl) && (
            <div className="flex items-start gap-2 rounded-xl border border-border bg-secondary/70 p-3 text-[11px] text-muted-foreground">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="space-y-1">
                <div className="font-medium text-foreground">
                  Connecting from Android Phone
                </div>
                <p>
                  <code>127.0.0.1:3001</code> refers to the phone itself, not your laptop. For
                  mobile testing without a tunnel, use <strong>Demo Mode</strong>. To inspect your
                  laptop live from Android on HTTPS, expose port <code>3001</code> over an HTTPS
                  tunnel (e.g. Cloudflare Tunnel), add{' '}
                  <code>https://hardwareiq-ai.vercel.app</code> to <code>ALLOWED_ORIGINS</code> in{' '}
                  <code>backend/.env</code>, and paste the HTTPS tunnel URL above.
                </p>
              </div>
            </div>
          )}

          <div className="border-t border-border/60 pt-4">
            <label className="mb-1.5 flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Ollama Model Selection
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-background px-3 text-xs sm:h-9 sm:min-h-0 sm:w-auto"
              >
                <option value="auto">Auto (Backend Default)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Gemini Cloud API)</option>
                <option value="gemini-3.5-flash">gemini-3.5-flash (Gemini Cloud API)</option>
                <option value="gemini-flash-latest">gemini-flash-latest (Gemini Cloud API)</option>
                <option value="gemini-pro-latest">gemini-pro-latest (Gemini Cloud API)</option>
                <option value="qwen2.5:7b-instruct">qwen2.5:7b-instruct (Local Ollama)</option>
                <option value="qwen2.5:3b-instruct">qwen2.5:3b-instruct (Local Ollama)</option>
                {(modelsQuery.data?.models ?? [])
                  .filter(
                    (m) =>
                      ![
                        'gemini-3.5-flash-lite',
                        'gemini-3.5-flash',
                        'gemini-flash-latest',
                        'gemini-pro-latest',
                        'qwen2.5:7b-instruct',
                        'qwen2.5:3b-instruct',
                      ].includes(m.name),
                  )
                  .map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name} {m.parameterSize ? `(${m.parameterSize})` : ''}
                    </option>
                  ))}
              </select>
              <span className="text-muted-foreground">
                {mode === 'demo'
                  ? 'Used when switched to Live Mode'
                  : modelsQuery.data?.available
                    ? `${modelsQuery.data.models.length} local model(s) detected`
                    : 'Start Ollama locally to load installed models'}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy, Cloud Sync & Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Privacy, Cloud Sync & Account
          </CardTitle>
          <CardDescription>
            Cloud synchronization is strictly opt-in; raw hardware serial numbers are never uploaded
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Exclude Sensitive Identifiers</div>
              <div className="text-muted-foreground">
                Redact serial numbers, UUIDs, and asset tags from AI context and exports
              </div>
            </div>
            <Switch
              checked={privacyExcludeSensitive}
              onCheckedChange={setPrivacyExcludeSensitive}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">Optional Firestore Cloud Sync</div>
              <div className="text-muted-foreground">
                Sync preferences and conversations when signed into Firebase
              </div>
            </div>
            <Switch
              checked={cloudSyncEnabled}
              onCheckedChange={setCloudSyncEnabled}
              disabled={!firebaseReady}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div>
              <div className="font-medium">Firebase Account</div>
              <div className="text-muted-foreground">
                {user
                  ? `Signed in as ${user.email}`
                  : firebaseReady
                    ? 'Currently in Local Guest Mode'
                    : 'Guest Mode (Firebase env not configured)'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {user ? (
                <>
                  <Button size="sm" variant="outline" onClick={handleSyncNow}>
                    <Cloud className="h-3.5 w-3.5" />
                    Sync Now
                  </Button>
                  <Button size="sm" variant="outline" onClick={handlePullCloudChats}>
                    Restore Chats
                  </Button>
                  <Button size="sm" variant="destructive" onClick={logout}>
                    Sign Out
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setAuthModalOpen(true)}>
                  <KeyRound className="h-3.5 w-3.5" />
                  Sign In / Reset Password
                </Button>
              )}
            </div>
          </div>

          {syncStatus && <p className="text-[11px] text-primary">{syncStatus}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div>
              <div className="font-medium">Local Chat History ({conversations.length})</div>
              <div className="text-muted-foreground">Clear stored conversations from this browser</div>
            </div>
            <Button
              size="sm"
              variant="destructive"
              onClick={clearAllConversations}
              disabled={conversations.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat History
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
