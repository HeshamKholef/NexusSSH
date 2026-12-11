import React, { useState, useEffect } from 'react';
import {
  Folder,
  File,
  Upload,
  Download,
  ArrowUp,
  RefreshCw,
  FolderPlus,
  Trash2,
  Edit2,
  HardDrive,
  Cloud,
  ChevronRight,
  Terminal as TerminalIcon,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { SessionTab, SFTPFileItem, TransferItem } from '../../types';
import { tauriApi } from '@/lib/tauri-api';

interface SftpViewProps {
  session: SessionTab;
  onSwitchToTerminal: () => void;
}

export const SftpView: React.FC<SftpViewProps> = ({ session, onSwitchToTerminal }) => {
  // Remote state
  const [remotePath, setRemotePath] = useState('.');
  const [remoteFiles, setRemoteFiles] = useState<SFTPFileItem[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [selectedRemote, setSelectedRemote] = useState<SFTPFileItem | null>(null);

  // Local state
  const [localPath, setLocalPath] = useState('');
  const [localFiles, setLocalFiles] = useState<SFTPFileItem[]>([]);
  const [localLoading, setLocalLoading] = useState(false);
  const [selectedLocal, setSelectedLocal] = useState<SFTPFileItem | null>(null);

  // Transfer queue
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [showQueue, setShowQueue] = useState(false);

  // Path input editing
  const [editingRemotePath, setEditingRemotePath] = useState(false);
  const [remoteInputVal, setRemoteInputVal] = useState(remotePath);
  const [editingLocalPath, setEditingLocalPath] = useState(false);
  const [localInputVal, setLocalInputVal] = useState(localPath);

  // Initial load
  useEffect(() => {
    // Get default local path
    tauriApi.getDefaultPaths().then((paths) => {
      setLocalPath(paths.home);
      setLocalInputVal(paths.home);
      loadLocal(paths.home);
    });

    loadRemote('.');

    // Listen for transfer progress
    const removeTransferListener = tauriApi.onTransferProgress((data) => {
      setTransfers((prev) =>
        prev.map((t) => {
          if (t.id === data.transferId) {
            return {
              ...t,
              transferred: data.transferred ?? t.transferred,
              speed: data.speed ?? t.speed,
              progress: data.progress ?? t.progress,
              status: data.status ?? t.status,
              error: data.error,
            };
          }
          return t;
        })
      );
    });

    return () => {
      if (removeTransferListener) removeTransferListener();
    };
  }, [session.sessionId]);

  const loadRemote = async (pathToGo: string) => {
    setRemoteLoading(true);
    try {
      const files = await tauriApi.listRemoteSFTP(session.sessionId, pathToGo);
      setRemoteFiles(files);
      setRemotePath(pathToGo);
      setRemoteInputVal(pathToGo);
      setSelectedRemote(null);
    } catch (err: any) {
      console.error('Remote SFTP error:', err);
    } finally {
      setRemoteLoading(false);
    }
  };

  const loadLocal = async (pathToGo: string) => {
    setLocalLoading(true);
    try {
      const files = await tauriApi.listLocalFiles(pathToGo);
      setLocalFiles(files);
      setLocalPath(pathToGo);
      setLocalInputVal(pathToGo);
      setSelectedLocal(null);
    } catch (err: any) {
      console.error('Local FS error:', err);
    } finally {
      setLocalLoading(false);
    }
  };

  // Navigations
  const goUpRemote = () => {
    if (remotePath === '.' || remotePath === '/') return;
    const parts = remotePath.split('/').filter(Boolean);
    parts.pop();
    const up = parts.length === 0 ? '/' : '/' + parts.join('/');
    loadRemote(up);
  };

  const goUpLocal = () => {
    const isWin = localPath.includes('\\');
    const sep = isWin ? '\\' : '/';
    const parts = localPath.split(sep).filter(Boolean);
    if (parts.length <= 1) return;
    parts.pop();
    const up = isWin ? parts.join('\\') : '/' + parts.join('/');
    loadLocal(up);
  };

  // Upload: Local -> Remote
  const handleUpload = async () => {
    if (!selectedLocal || selectedLocal.isDirectory) return;
    const transferId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const destination =
      remotePath.endsWith('/')
        ? `${remotePath}${selectedLocal.name}`
        : `${remotePath}/${selectedLocal.name}`;

    const newTransfer: TransferItem = {
      id: transferId,
      sessionId: session.sessionId,
      filename: selectedLocal.name,
      localPath: selectedLocal.path,
      remotePath: destination,
      direction: 'upload',
      size: selectedLocal.size,
      transferred: 0,
      speed: 0,
      progress: 0,
      status: 'transferring',
    };

    setTransfers((prev) => [newTransfer, ...prev]);
    setShowQueue(true);

    try {
      await tauriApi.uploadSFTP(
        transferId,
        session.sessionId,
        selectedLocal.path,
        destination
      );
      loadRemote(remotePath);
    } catch (err: any) {
      console.error('Upload failed:', err);
    }
  };

  // Download: Remote -> Local
  const handleDownload = async () => {
    if (!selectedRemote || selectedRemote.isDirectory) return;
    const transferId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const isWin = localPath.includes('\\');
    const sep = isWin ? '\\' : '/';
    const destination = `${localPath}${sep}${selectedRemote.name}`;

    const newTransfer: TransferItem = {
      id: transferId,
      sessionId: session.sessionId,
      filename: selectedRemote.name,
      localPath: destination,
      remotePath: selectedRemote.path,
      direction: 'download',
      size: selectedRemote.size,
      transferred: 0,
      speed: 0,
      progress: 0,
      status: 'transferring',
    };

    setTransfers((prev) => [newTransfer, ...prev]);
    setShowQueue(true);

    try {
      await tauriApi.downloadSFTP(
        transferId,
        session.sessionId,
        selectedRemote.path,
        destination
      );
      loadLocal(localPath);
    } catch (err: any) {
      console.error('Download failed:', err);
    }
  };

  // Create remote folder
  const handleNewFolderRemote = async () => {
    const name = prompt('Enter new folder name:');
    if (!name) return;
    const newDirPath = remotePath.endsWith('/')
      ? `${remotePath}${name}`
      : `${remotePath}/${name}`;
    try {
      await tauriApi.mkdirRemoteSFTP(session.sessionId, newDirPath);
      loadRemote(remotePath);
    } catch (err: any) {
      alert(`Failed to create folder: ${err.message}`);
    }
  };

  // Delete remote file/dir
  const handleDeleteRemote = async () => {
    if (!selectedRemote) return;
    if (!confirm(`Are you sure you want to delete "${selectedRemote.name}"?`)) return;
    try {
      await tauriApi.deleteRemoteSFTP(
        session.sessionId,
        selectedRemote.path,
        selectedRemote.isDirectory
      );
      loadRemote(remotePath);
      setSelectedRemote(null);
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0f1117] overflow-hidden select-none">
      {/* Top Bar with Host metadata & Switch to Terminal */}
      <div className="h-10 bg-[#12151e] border-b border-white/[0.06] flex items-center justify-between px-3">
        <div className="flex items-center space-x-2 text-xs">
          <Cloud className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-slate-200">SFTP File Explorer</span>
          <span className="text-slate-500 font-mono text-[11px]">
            {session.username}@{session.hostname}:{session.port}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {transfers.length > 0 && (
            <button
              onClick={() => setShowQueue(!showQueue)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.1] text-xs font-mono text-slate-300 transition-colors"
            >
              <span>Transfers ({transfers.filter((t) => t.status === 'transferring').length} active)</span>
            </button>
          )}

          <button
            onClick={onSwitchToTerminal}
            className="flex items-center space-x-1.5 px-3 py-1 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium transition-colors"
          >
            <TerminalIcon className="w-3.5 h-3.5 text-indigo-400" />
            <span>Terminal</span>
          </button>
        </div>
      </div>

      {/* Main Dual-Panel Explorer */}
      <div className="flex-1 flex overflow-hidden p-3 gap-3">
        {/* LEFT PANEL: LOCAL FILES */}
        <div className="flex-1 flex flex-col rounded-xl bg-[#141824] border border-white/[0.06] overflow-hidden">
          {/* Header & Path */}
          <div className="p-2.5 bg-[#181d2c] border-b border-white/[0.06] flex items-center justify-between space-x-2">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200">
              <HardDrive className="w-4 h-4 text-slate-400" />
              <span>Local Storage</span>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={goUpLocal}
                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white"
                title="Go Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => loadLocal(localPath)}
                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white"
                title="Refresh Local"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Breadcrumb / Path Input */}
          <div className="px-3 py-1.5 bg-[#12151e] border-b border-white/[0.04] text-[11px] font-mono text-slate-400 truncate">
            {editingLocalPath ? (
              <input
                type="text"
                value={localInputVal}
                onChange={(e) => setLocalInputVal(e.target.value)}
                onBlur={() => {
                  setEditingLocalPath(false);
                  loadLocal(localInputVal);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setEditingLocalPath(false);
                    loadLocal(localInputVal);
                  }
                }}
                autoFocus
                className="w-full bg-transparent border-none text-slate-200 focus:outline-none"
              />
            ) : (
              <span
                onClick={() => setEditingLocalPath(true)}
                className="cursor-pointer hover:text-indigo-300"
                title="Click to edit path"
              >
                {localPath || '/'}
              </span>
            )}
          </div>

          {/* Local File List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.02]">
            {localLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading local directory...</div>
            ) : localFiles.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Empty directory</div>
            ) : (
              localFiles.map((file) => {
                const isSelected = selectedLocal?.name === file.name;
                return (
                  <div
                    key={file.name}
                    onClick={() => setSelectedLocal(file)}
                    onDoubleClick={() => {
                      if (file.isDirectory) loadLocal(file.path);
                    }}
                    className={`flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-600/25 text-white'
                        : 'text-slate-300 hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      {file.isDirectory ? (
                        <Folder className="w-4 h-4 text-indigo-400 shrink-0" />
                      ) : (
                        <File className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate">{file.name}</span>
                    </div>

                    <div className="flex items-center space-x-3 text-[11px] text-slate-500 font-mono shrink-0">
                      <span>{file.isDirectory ? 'dir' : formatBytes(file.size)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER ACTION BUTTONS (Upload / Download) */}
        <div className="flex flex-col items-center justify-center space-y-3 px-1">
          <button
            onClick={handleUpload}
            disabled={!selectedLocal || selectedLocal.isDirectory}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center space-y-1 transition-all ${
              selectedLocal && !selectedLocal.isDirectory
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-600/30'
                : 'bg-white/[0.02] text-slate-600 border-white/[0.04] cursor-not-allowed'
            }`}
            title="Upload Selected File to Remote"
          >
            <Upload className="w-5 h-5" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">Upload</span>
          </button>

          <button
            onClick={handleDownload}
            disabled={!selectedRemote || selectedRemote.isDirectory}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center space-y-1 transition-all ${
              selectedRemote && !selectedRemote.isDirectory
                ? 'bg-cyan-600 hover:bg-cyan-500 text-white border-cyan-400 shadow-lg shadow-cyan-600/30'
                : 'bg-white/[0.02] text-slate-600 border-white/[0.04] cursor-not-allowed'
            }`}
            title="Download Selected File to Local"
          >
            <Download className="w-5 h-5" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">Download</span>
          </button>
        </div>

        {/* RIGHT PANEL: REMOTE FILES */}
        <div className="flex-1 flex flex-col rounded-xl bg-[#141824] border border-white/[0.06] overflow-hidden">
          {/* Header & Controls */}
          <div className="p-2.5 bg-[#181d2c] border-b border-white/[0.06] flex items-center justify-between space-x-2">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200">
              <Cloud className="w-4 h-4 text-cyan-400" />
              <span>Remote Server ({session.hostname})</span>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={handleNewFolderRemote}
                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white"
                title="New Remote Folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
              {selectedRemote && (
                <button
                  onClick={handleDeleteRemote}
                  className="p-1 rounded hover:bg-rose-500/20 text-rose-400 hover:text-rose-300"
                  title="Delete Selected Remote Item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={goUpRemote}
                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white"
                title="Go Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => loadRemote(remotePath)}
                className="p-1 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white"
                title="Refresh Remote"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Remote Breadcrumb / Path Input */}
          <div className="px-3 py-1.5 bg-[#12151e] border-b border-white/[0.04] text-[11px] font-mono text-slate-400 truncate">
            {editingRemotePath ? (
              <input
                type="text"
                value={remoteInputVal}
                onChange={(e) => setRemoteInputVal(e.target.value)}
                onBlur={() => {
                  setEditingRemotePath(false);
                  loadRemote(remoteInputVal);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setEditingRemotePath(false);
                    loadRemote(remoteInputVal);
                  }
                }}
                autoFocus
                className="w-full bg-transparent border-none text-slate-200 focus:outline-none"
              />
            ) : (
              <span
                onClick={() => setEditingRemotePath(true)}
                className="cursor-pointer hover:text-cyan-300"
                title="Click to edit path"
              >
                {remotePath || '/'}
              </span>
            )}
          </div>

          {/* Remote File List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.02]">
            {remoteLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading remote directory...</div>
            ) : remoteFiles.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Empty directory</div>
            ) : (
              remoteFiles.map((file) => {
                const isSelected = selectedRemote?.name === file.name;
                return (
                  <div
                    key={file.name}
                    onClick={() => setSelectedRemote(file)}
                    onDoubleClick={() => {
                      if (file.isDirectory) loadRemote(file.path);
                    }}
                    className={`flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-600/25 text-white'
                        : 'text-slate-300 hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      {file.isDirectory ? (
                        <Folder className="w-4 h-4 text-cyan-400 shrink-0" />
                      ) : (
                        <File className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate">{file.name}</span>
                    </div>

                    <div className="flex items-center space-x-3 text-[11px] text-slate-500 font-mono shrink-0">
                      <span>{file.permissions ? `${file.permissions}` : ''}</span>
                      <span>{file.isDirectory ? 'dir' : formatBytes(file.size)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM TRANSFER QUEUE DRAWER */}
      {showQueue && (
        <div className="h-44 bg-[#12151e] border-t border-white/[0.08] flex flex-col overflow-hidden">
          <div className="h-8 bg-[#181d2c] border-b border-white/[0.06] flex items-center justify-between px-3 text-xs">
            <span className="font-semibold text-slate-300">
              Active Transfers & Queue ({transfers.length})
            </span>
            <button
              onClick={() => setShowQueue(false)}
              className="p-1 rounded text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {transfers.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-4">No active or past transfers</div>
            ) : (
              transfers.map((t) => (
                <div
                  key={t.id}
                  className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.04] flex items-center justify-between space-x-3 text-xs"
                >
                  <div className="flex items-center space-x-2 truncate w-1/3">
                    {t.direction === 'upload' ? (
                      <Upload className="w-4 h-4 text-indigo-400 shrink-0" />
                    ) : (
                      <Download className="w-4 h-4 text-cyan-400 shrink-0" />
                    )}
                    <span className="font-medium text-slate-200 truncate">{t.filename}</span>
                  </div>

                  {/* Progress bar */}
                  <div className="flex-1 flex items-center space-x-2">
                    <div className="flex-1 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          t.status === 'completed'
                            ? 'bg-emerald-400'
                            : t.status === 'failed'
                            ? 'bg-rose-500'
                            : 'bg-indigo-500'
                        }`}
                        style={{ width: `${t.progress}%` }}
                      ></div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 w-10 text-right">
                      {t.progress}%
                    </span>
                  </div>

                  {/* Status / Speed */}
                  <div className="w-28 text-right text-[11px] font-mono text-slate-400">
                    {t.status === 'transferring' ? (
                      <span>{formatBytes(t.speed)}/s</span>
                    ) : t.status === 'completed' ? (
                      <span className="text-emerald-400">Done</span>
                    ) : (
                      <span className="text-rose-400">Failed</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
