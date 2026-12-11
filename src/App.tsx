import React, { useState, useEffect } from 'react';
import { TitleBar } from './components/layout/TitleBar';
import { TabBar } from './components/layout/TabBar';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { TerminalView } from './components/terminal/TerminalView';
import { SftpView } from './components/sftp/SftpView';
import { KeyManagerView } from './components/keys/KeyManagerView';
import { SettingsView } from './components/settings/SettingsView';
import { ServerModal } from './components/dialogs/ServerModal';
import { GroupModal } from './components/dialogs/GroupModal';
import { QuickConnectModal } from './components/dialogs/QuickConnectModal';
import { HostKeyModal } from './components/dialogs/HostKeyModal';
import { BackupModal } from './components/backup/BackupModal';
import { LockScreen } from './components/security/LockScreen';
import { TwoFactorModal } from './components/security/TwoFactorModal';
import {
  Server,
  ServerGroup,
  SSHKey,
  SessionTab,
  ConnectionHistoryItem,
  AppSettings,
} from './types';
import { tauriApi, setClipboardAutoClearTimeout } from '@/lib/tauri-api';

export const App: React.FC = () => {
  // Security & App Lock State
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [is2FaEnabled, setIs2FaEnabled] = useState(false);
  const [twoFactorModalOpen, setTwoFactorModalOpen] = useState(false);

  // Navigation & Tabs
  const [currentView, setCurrentView] = useState<'all' | 'favorites' | 'history' | 'keys' | 'settings'>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(undefined);
  const [tabs, setTabs] = useState<SessionTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('dashboard');

  // Stored Entities
  const [servers, setServers] = useState<Server[]>([]);
  const [groups, setGroups] = useState<ServerGroup[]>([]);
  const [keys, setKeys] = useState<SSHKey[]>([]);
  const [history, setHistory] = useState<ConnectionHistoryItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'dark',
    terminalFont: "'JetBrains Mono', monospace",
    terminalFontSize: 14,
    cursorStyle: 'block',
    cursorBlink: true,
    scrollback: 5000,
    copyOnSelect: true,
    clearClipboardTimeout: 30,
    appLockEnabled: false,
    hasAppLockPassword: false,
    defaultDownloadDir: '',
    keepaliveInterval: 30,
    rightClickAction: 'paste',
    terminalTheme: 'cyberpunk',
  });

  // Dialogs
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverToEdit, setServerToEdit] = useState<Server | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupToEdit, setGroupToEdit] = useState<ServerGroup | null>(null);
  const [quickConnectOpen, setQuickConnectOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [hostKeyVerifyData, setHostKeyVerifyData] = useState<any | null>(null);

  // Check Master Lock on startup
  const checkSecurityLock = async () => {
    try {
      const authStatus = await tauriApi.getAuthStatus();
      if (authStatus.isLockEnabled) {
        setIsAppLocked(true);
        setIs2FaEnabled(authStatus.is2FaEnabled);
      } else {
        setIsAppLocked(false);
      }
    } catch (err) {
      console.error('Security check error:', err);
    }
  };

  // Load all initial data
  const loadData = async () => {
    try {
      const [srvs, grps, kys, hist, rawSettings] = await Promise.all([
        tauriApi.listServers(),
        tauriApi.listGroups(),
        tauriApi.listKeys(),
        tauriApi.listHistory(),
        tauriApi.getSettings(),
      ]);

      setServers(srvs || []);
      setGroups(grps || []);
      setKeys(kys || []);
      setHistory(hist || []);

      if (rawSettings && Object.keys(rawSettings).length > 0) {
        setSettings((prev) => ({
          ...prev,
          terminalFontSize: rawSettings.terminalFontSize ? Number(rawSettings.terminalFontSize) : prev.terminalFontSize,
          terminalFont: rawSettings.terminalFont || prev.terminalFont,
          scrollback: rawSettings.scrollback ? Number(rawSettings.scrollback) : prev.scrollback,
          clearClipboardTimeout: rawSettings.clearClipboardTimeout ? Number(rawSettings.clearClipboardTimeout) : prev.clearClipboardTimeout,
          keepaliveInterval: rawSettings.keepaliveInterval ? Number(rawSettings.keepaliveInterval) : prev.keepaliveInterval,
          rightClickAction: (rawSettings.rightClickAction as any) || prev.rightClickAction || 'menu',
          terminalTheme: rawSettings.terminalTheme || prev.terminalTheme || 'cyberpunk',
          copyOnSelect:
            rawSettings.copyOnSelect !== undefined
              ? rawSettings.copyOnSelect === 'true' ||
                rawSettings.copyOnSelect === '1' ||
                (rawSettings.copyOnSelect as any) === true
              : prev.copyOnSelect,
        }));
      }

      // Arm the clipboard auto-clear timer from the stored setting
      // (0 = disabled; default 30 s).
      setClipboardAutoClearTimeout(
        rawSettings?.clearClipboardTimeout
          ? Number(rawSettings.clearClipboardTimeout)
          : 30,
      );
    } catch (err) {
      console.error('Error loading data:', err);
    }
  };

  useEffect(() => {
    checkSecurityLock();
    loadData();

    // Listen for SSH connection status updates
    const removeStatusListener = tauriApi.onSSHStatus((event) => {
      setTabs((prev) =>
        prev.map((t) => {
          if (t.sessionId === event.sessionId) {
            return {
              ...t,
              status: event.status as any,
              errorMessage: event.error,
            };
          }
          return t;
        })
      );
    });

    // Listen for host key verification requests. The Tauri payload uses
    // isChanged / knownFingerprint; the modal speaks isMismatch /
    // oldFingerprint — normalize both shapes here so the MITM warning
    // branch can trigger.
    const removeHostKeyListener = tauriApi.onHostKeyVerify((data) => {
      setHostKeyVerifyData({
        ...data,
        isMismatch:
          (data as any).isChanged ?? (data as any).isMismatch ?? false,
        oldFingerprint:
          (data as any).knownFingerprint ?? (data as any).oldFingerprint,
      });
    });

    return () => {
      if (removeStatusListener) removeStatusListener();
      if (removeHostKeyListener) removeHostKeyListener();
    };
  }, []);

  // Connect to server (starts real SSH session)
  const handleConnectServer = async (server: Server, initialMode: 'terminal' | 'sftp' = 'terminal') => {
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newTab: SessionTab = {
      id: sessionId,
      sessionId,
      serverId: server.id,
      title: server.name,
      mode: initialMode,
      status: 'connecting',
      hostname: server.hostname,
      port: server.port,
      username: server.username,
    };

    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(sessionId);

    try {
      await tauriApi.connectSSH({
        sessionId,
        serverId: server.id,
        serverName: server.name,
        hostname: server.hostname,
        port: server.port,
        username: server.username,
        authType: server.authType,
        keyId: server.keyId,
        keepaliveInterval: settings.keepaliveInterval,
      });
      loadData();
    } catch (err: any) {
      console.error('Connect failed:', err);
    }
  };

  // Quick connect handler
  const handleQuickConnect = async (opts: any) => {
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let serverId: string | undefined = undefined;

    if (opts.saveProfile) {
      serverId = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newServer: Server = {
        id: serverId,
        name: opts.hostname,
        hostname: opts.hostname,
        port: opts.port,
        username: opts.username,
        authType: opts.authType,
        keyId: opts.keyId,
        tags: ['quick-connect'],
        favorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await tauriApi.saveServer(newServer, opts.password);
      loadData();
    }

    const newTab: SessionTab = {
      id: sessionId,
      sessionId,
      serverId,
      title: opts.hostname,
      mode: 'terminal',
      status: 'connecting',
      hostname: opts.hostname,
      port: opts.port,
      username: opts.username,
    };

    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(sessionId);

    try {
      await tauriApi.connectSSH({
        sessionId,
        serverId,
        serverName: opts.hostname,
        hostname: opts.hostname,
        port: opts.port,
        username: opts.username,
        authType: opts.authType,
        password: opts.password,
        keyId: opts.keyId,
      });
    } catch (err: any) {
      console.error('Quick connect error:', err);
    }
  };

  const handleCloseTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    tauriApi.disconnectSSH(tabId);
    setTabs((prev) => prev.filter((t) => t.id !== tabId));
    if (activeTabId === tabId) {
      setActiveTabId('dashboard');
    }
  };

  const handleHostKeyResponse = (verificationId: string, trust: boolean) => {
    tauriApi.respondHostKey(verificationId, trust);
    setHostKeyVerifyData(null);
  };

  // If application is locked, show LockScreen
  if (isAppLocked) {
    return (
      <LockScreen
        is2FaEnabled={is2FaEnabled}
        onUnlocked={() => setIsAppLocked(false)}
      />
    );
  }

  const activeSessionTab = tabs.find((t) => t.id === activeTabId);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#08090f] text-slate-100 overflow-hidden font-sans">
      {/* Frameless Title Bar */}
      <TitleBar
        activeCount={tabs.filter((t) => t.status === 'connected').length}
        onQuickConnect={() => setQuickConnectOpen(true)}
        onOpenBackup={() => setBackupModalOpen(true)}
      />

      {/* Tabs Navigation Header */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewConnection={() => setQuickConnectOpen(true)}
      />

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Dashboard Workspace */}
        <div
          className={`flex-1 flex h-full overflow-hidden ${
            activeTabId === 'dashboard' ? 'flex' : 'hidden'
          }`}
        >
          {/* Navigation Sidebar */}
          <Sidebar
            currentView={currentView}
            onSelectView={(v: any) => setCurrentView(v)}
            serverCount={servers.length}
            favoriteCount={servers.filter((s) => s.favorite).length}
            groups={groups}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onAddGroup={() => {
              setGroupToEdit(null);
              setGroupModalOpen(true);
            }}
            keyCount={keys.length}
          />

          {/* Dynamic View Panel */}
          {currentView === 'keys' ? (
            <KeyManagerView keys={keys} onRefresh={loadData} />
          ) : currentView === 'settings' ? (
            <SettingsView
              settings={settings}
              onUpdateSettings={(updated) => {
                setSettings((prev) => ({ ...prev, ...updated }));
                for (const [k, v] of Object.entries(updated)) {
                  tauriApi.saveSetting(k, String(v));
                }
                if (updated.clearClipboardTimeout !== undefined) {
                  setClipboardAutoClearTimeout(updated.clearClipboardTimeout);
                }
              }}
              onOpenBackup={() => setBackupModalOpen(true)}
              onOpenTwoFactor={() => setTwoFactorModalOpen(true)}
              onClearHistory={async () => {
                await tauriApi.clearHistory();
                loadData();
              }}
            />
          ) : (
            <DashboardView
              servers={servers}
              groups={groups}
              keys={keys}
              history={history}
              selectedGroupId={selectedGroupId}
              filterMode={currentView}
              onConnect={(s) => handleConnectServer(s, 'terminal')}
              onOpenSftp={(s) => handleConnectServer(s, 'sftp')}
              onAddServer={() => {
                setServerToEdit(null);
                setServerModalOpen(true);
              }}
              onEditServer={(s) => {
                setServerToEdit(s);
                setServerModalOpen(true);
              }}
              onDeleteServer={async (id) => {
                if (confirm('Delete this server profile?')) {
                  await tauriApi.deleteServer(id);
                  loadData();
                }
              }}
              onToggleFavorite={async (s) => {
                const updated = { ...s, favorite: !s.favorite };
                await tauriApi.saveServer(updated);
                loadData();
              }}
              onQuickConnect={() => setQuickConnectOpen(true)}
              onSelectGroup={setSelectedGroupId}
              onClearHistory={async () => {
                await tauriApi.clearHistory();
                loadData();
              }}
            />
          )}
        </div>

        {/* Active SSH / SFTP Sessions (Persistent in DOM to prevent freezing!) */}
        {tabs.map((tab) => {
          const isTabActive = activeTabId === tab.id;
          return (
            <div
              key={tab.id}
              className={`flex-1 flex flex-col h-full overflow-hidden ${
                isTabActive ? 'flex' : 'hidden'
              }`}
            >
              {/* Terminal View (always kept mounted, toggled via CSS) */}
              <div
                className={`flex-1 flex flex-col h-full ${
                  tab.mode === 'terminal' ? 'flex' : 'hidden'
                }`}
              >
                <TerminalView
                  session={tab}
                  settings={settings}
                  isVisible={isTabActive && tab.mode === 'terminal'}
                  onOpenSftp={() => {
                    setTabs((prev) =>
                      prev.map((t) => (t.id === tab.id ? { ...t, mode: 'sftp' } : t))
                    );
                  }}
                  onReconnect={() => {
                    const s = servers.find((item) => item.id === tab.serverId);
                    if (s) handleConnectServer(s, 'terminal');
                  }}
                  onUpdateTheme={(themeKey) => {
                    setSettings((prev) => ({ ...prev, terminalTheme: themeKey }));
                  }}
                />
              </div>

              {/* SFTP View (always kept mounted, toggled via CSS) */}
              <div
                className={`flex-1 flex flex-col h-full ${
                  tab.mode === 'sftp' ? 'flex' : 'hidden'
                }`}
              >
                <SftpView
                  session={tab}
                  onSwitchToTerminal={() => {
                    setTabs((prev) =>
                      prev.map((t) => (t.id === tab.id ? { ...t, mode: 'terminal' } : t))
                    );
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* MODALS */}
      <ServerModal
        isOpen={serverModalOpen}
        serverToEdit={serverToEdit}
        groups={groups}
        keys={keys}
        onClose={() => setServerModalOpen(false)}
        onSave={async (srv, pwd) => {
          await tauriApi.saveServer(srv, pwd);
          loadData();
        }}
        onOpenKeyModal={() => {
          setServerModalOpen(false);
          setCurrentView('keys');
        }}
      />

      <GroupModal
        isOpen={groupModalOpen}
        groupToEdit={groupToEdit}
        onClose={() => setGroupModalOpen(false)}
        onSave={async (grp) => {
          await tauriApi.saveGroup(grp);
          loadData();
        }}
        onDelete={async (gid) => {
          await tauriApi.deleteGroup(gid);
          loadData();
        }}
      />

      <QuickConnectModal
        isOpen={quickConnectOpen}
        keys={keys}
        onClose={() => setQuickConnectOpen(false)}
        onConnect={handleQuickConnect}
      />

      <HostKeyModal
        data={hostKeyVerifyData}
        onRespond={handleHostKeyResponse}
      />

      <BackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        onSuccess={loadData}
      />

      <TwoFactorModal
        isOpen={twoFactorModalOpen}
        onClose={() => setTwoFactorModalOpen(false)}
        onSuccess={loadData}
      />
    </div>
  );
};
