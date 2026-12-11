import React, { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import {
  ZoomIn,
  ZoomOut,
  Trash2,
  Copy,
  ClipboardPaste,
  RefreshCw,
  FolderGit2,
  Terminal as TerminalIcon,
  AlertCircle,
  MousePointer,
  Check,
  Palette,
} from 'lucide-react';
import { SessionTab, AppSettings } from '../../types';
import { TERMINAL_THEMES } from './TerminalThemes';
import { tauriApi } from '@/lib/tauri-api';

interface TerminalViewProps {
  session: SessionTab;
  settings: AppSettings;
  isVisible: boolean;
  onOpenSftp: () => void;
  onReconnect: () => void;
  onUpdateTheme?: (theme: string) => void;
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  session,
  settings,
  isVisible,
  onOpenSftp,
  onReconnect,
  onUpdateTheme,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [fontSize, setFontSize] = useState(settings.terminalFontSize || 14);
  const [selectedTheme, setSelectedTheme] = useState(settings.terminalTheme || 'cyberpunk');
  const [hasSelection, setHasSelection] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);

  // Right-click context menu state
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  // Track settings in a ref to avoid stale closures in xterm event listeners
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const copyToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showCopiedToast = () => {
    setCopiedNotice(true);
    if (copyToastTimerRef.current) {
      clearTimeout(copyToastTimerRef.current);
    }
    copyToastTimerRef.current = setTimeout(() => setCopiedNotice(false), 1200);
  };

  const lastCopiedRef = useRef<string>('');
  const copyDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performCopy = (text: string) => {
    if (!text || typeof text !== 'string' || text.length === 0) return;
    if (text === lastCopiedRef.current) return;
    lastCopiedRef.current = text;
    tauriApi.copyToClipboard(text);
    showCopiedToast();
  };
  const performCopyRef = useRef(performCopy);
  performCopyRef.current = performCopy;

  const handlePaste = async () => {
    try {
      let text = '';
      text = await tauriApi.readClipboard();
      if (!text && typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        try {
          text = await navigator.clipboard.readText();
        } catch {}
      }

      if (text && typeof text === 'string' && text.length > 0) {
        tauriApi.writeSSH(session.sessionId, text);
        termRef.current?.focus();
      }
    } catch (err) {
      console.error('Paste error:', err);
    }
    setContextMenu(null);
  };
  const handlePasteRef = useRef(handlePaste);
  handlePasteRef.current = handlePaste;

  const handleCopySelection = () => {
    if (termRef.current && termRef.current.hasSelection()) {
      const selection = termRef.current.getSelection();
      if (selection && selection.length > 0) {
        performCopyRef.current(selection);
      }
    }
    setContextMenu(null);
  };

  const handleMouseUp = () => {
    if (copyDebounceTimerRef.current) {
      clearTimeout(copyDebounceTimerRef.current);
    }
    if (termRef.current?.hasSelection()) {
      const text = termRef.current.getSelection();
      if (text && text.length > 0 && settingsRef.current.copyOnSelect) {
        performCopyRef.current(text);
      }
    }
  };
  const handleMouseUpRef = useRef(handleMouseUp);
  handleMouseUpRef.current = handleMouseUp;

  const handleSelectAll = () => {
    termRef.current?.selectAll();
    setContextMenu(null);
  };

  const handleClear = () => {
    try {
      tauriApi.writeSSH(session.sessionId, '\x0c');
    } catch {}
    if (termRef.current) {
      termRef.current.write('\x1bc\x1b[3J\x1b[2J\x1b[H');
      termRef.current.clear();
    }
    setContextMenu(null);
  };

  const handleContextMenu = (e: React.MouseEvent | MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (settingsRef.current.rightClickAction === 'paste') {
      handlePasteRef.current();
    } else {
      setContextMenu({ x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY });
    }
  };
  const handleContextMenuRef = useRef(handleContextMenu);
  handleContextMenuRef.current = handleContextMenu;

  // Sync theme when settings change
  useEffect(() => {
    if (settings.terminalTheme && settings.terminalTheme !== selectedTheme) {
      setSelectedTheme(settings.terminalTheme);
      if (termRef.current && TERMINAL_THEMES[settings.terminalTheme]) {
        termRef.current.options.theme = TERMINAL_THEMES[settings.terminalTheme].theme;
      }
    }
  }, [settings.terminalTheme]);

  // Re-fit and refocus when becoming visible (prevents frozen window!)
  useEffect(() => {
    if (isVisible && termRef.current && fitAddonRef.current) {
      const timer = setTimeout(() => {
        try {
          fitAddonRef.current?.fit();
          termRef.current?.focus();
          if (termRef.current?.cols && termRef.current?.rows) {
            tauriApi.resizeSSH(
              session.sessionId,
              termRef.current.cols,
              termRef.current.rows
            );
          }
        } catch (err) {
          console.error('Terminal refit error:', err);
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isVisible]);

  useEffect(() => {
    if (!containerRef.current) return;

    const themeConfig = TERMINAL_THEMES[selectedTheme]?.theme || TERMINAL_THEMES.cyberpunk.theme;

    // Initialize xterm.js instance
    const term = new XTerm({
      fontFamily: settings.terminalFont || "'JetBrains Mono', monospace",
      fontSize: fontSize,
      cursorBlink: settings.cursorBlink !== false,
      cursorStyle: settings.cursorStyle || 'block',
      scrollback: settings.scrollback || 5000,
      theme: themeConfig,
      allowTransparency: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    term.open(containerRef.current);
    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Initial fit
    setTimeout(() => {
      try {
        fitAddon.fit();
        if (term.cols && term.rows) {
          tauriApi.resizeSSH(session.sessionId, term.cols, term.rows);
        }
      } catch (err) {
        console.error('Fit error:', err);
      }
    }, 100);

    // Keystroke handler with smart copy/paste
    term.attachCustomKeyEventHandler((event) => {
      // Only handle keydown to prevent duplicate executions on keyup
      if (event.type !== 'keydown') return true;

      // Ctrl+C: If text is selected, copy it!
      if (event.ctrlKey && event.key.toLowerCase() === 'c') {
        if (term.hasSelection()) {
          const selectedText = term.getSelection();
          if (selectedText && selectedText.length > 0) {
            performCopyRef.current(selectedText);
          }
          return false; // prevent sending ^C to terminal
        }
      }

      // Ctrl+V: Paste clipboard content directly
      if (event.ctrlKey && event.key.toLowerCase() === 'v') {
        handlePasteRef.current();
        return false;
      }

      // Shift+Insert: Paste clipboard
      if (event.shiftKey && event.key === 'Insert') {
        handlePasteRef.current();
        return false;
      }

      // Ctrl+Insert: Copy selection
      if (event.ctrlKey && event.key === 'Insert') {
        if (term.hasSelection()) {
          const selectedText = term.getSelection();
          if (selectedText && selectedText.length > 0) {
            performCopyRef.current(selectedText);
          }
          return false;
        }
      }

      return true;
    });

    // Keystroke forwarding
    const onDataDisposable = term.onData((data) => {
      tauriApi.writeSSH(session.sessionId, data);
    });

    // Selection change tracking with live settings check
    term.onSelectionChange(() => {
      const selected = term.hasSelection();
      setHasSelection(selected);

      if (!selected) {
        lastCopiedRef.current = '';
        if (copyDebounceTimerRef.current) {
          clearTimeout(copyDebounceTimerRef.current);
        }
      } else if (settingsRef.current.copyOnSelect) {
        // Debounce copy on selection so dragging is buttery smooth without IPC flooding
        if (copyDebounceTimerRef.current) {
          clearTimeout(copyDebounceTimerRef.current);
        }
        copyDebounceTimerRef.current = setTimeout(() => {
          if (term.hasSelection()) {
            const text = term.getSelection();
            if (text && text.length > 0) {
              performCopyRef.current(text);
            }
          }
        }, 220);
      }
    });

    // Native DOM listeners with capture to ensure right-click paste & mouseup copy are never intercepted
    const container = containerRef.current;
    const onNativeContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      handleContextMenuRef.current(e);
    };

    const onNativeMouseDown = (e: MouseEvent) => {
      // If right click paste is active, prevent xterm from clearing selection on mousedown
      if (e.button === 2 && settingsRef.current.rightClickAction === 'paste') {
        e.preventDefault();
      }
    };

    const onNativeMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        setTimeout(() => {
          handleMouseUpRef.current();
        }, 15);
      }
    };

    const onWindowMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        setTimeout(() => {
          handleMouseUpRef.current();
        }, 15);
      }
    };

    if (container) {
      container.addEventListener('contextmenu', onNativeContextMenu, { capture: true });
      container.addEventListener('mousedown', onNativeMouseDown, { capture: true });
      container.addEventListener('mouseup', onNativeMouseUp, { capture: true });
    }
    window.addEventListener('mouseup', onWindowMouseUp);

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        if (term.cols && term.rows) {
          tauriApi.resizeSSH(session.sessionId, term.cols, term.rows);
        }
      } catch (err) {
        // Ignore during resize
      }
    });

    resizeObserver.observe(containerRef.current);

    // Listen for SSH server output
    const removeDataListener = tauriApi.onSSHData((event) => {
      if (event.sessionId === session.sessionId) {
        term.write(event.data);
      }
    });

    // Clean connection header (replaces the old figlet banner, whose
    // glyphs overlapped at narrow widths). Short fixed-width lines using
    // standard ANSI colors so they follow the active terminal theme.
    const motdLines = [
      `\x1b[1;36m◆ NexusSSH\x1b[0m \x1b[90mv1.0.0 · secure shell\x1b[0m`,
      '\x1b[90m────────────────────────────────────────────────────────\x1b[0m',
      `\x1b[32m➜\x1b[0m \x1b[1m${session.title}\x1b[0m \x1b[90m${session.username}@${session.hostname}:${session.port}\x1b[0m`,
      '\x1b[90mEstablishing secure SSH connection…\x1b[0m\r\n',
    ];

    motdLines.forEach((line) => term.writeln(line));

    return () => {
      window.removeEventListener('mouseup', onWindowMouseUp);
      if (container) {
        container.removeEventListener('contextmenu', onNativeContextMenu, { capture: true });
        container.removeEventListener('mousedown', onNativeMouseDown, { capture: true });
        container.removeEventListener('mouseup', onNativeMouseUp, { capture: true });
      }
      resizeObserver.disconnect();
      onDataDisposable.dispose();
      if (removeDataListener) removeDataListener();
      term.dispose();
    };
  }, [session.sessionId]);

  // Switch color scheme
  const handleSelectTheme = (themeKey: string) => {
    setSelectedTheme(themeKey);
    setShowThemeMenu(false);
    if (termRef.current && TERMINAL_THEMES[themeKey]) {
      termRef.current.options.theme = TERMINAL_THEMES[themeKey].theme;
    }
    tauriApi.saveSetting('terminalTheme', themeKey);
    if (onUpdateTheme) {
      onUpdateTheme(themeKey);
    }
  };

  // Adjust font size dynamically
  const changeFontSize = (delta: number) => {
    const newSize = Math.max(10, Math.min(28, fontSize + delta));
    setFontSize(newSize);
    if (termRef.current) {
      termRef.current.options.fontSize = newSize;
      fitAddonRef.current?.fit();
      if (termRef.current.cols && termRef.current.rows) {
        tauriApi.resizeSSH(session.sessionId, termRef.current.cols, termRef.current.rows);
      }
    }
  };

  return (
    <div
      className="flex-1 flex flex-col h-full bg-[#08090f] overflow-hidden select-none relative"
      onClick={() => {
        setContextMenu(null);
        setShowThemeMenu(false);
      }}
    >
      {/* Top Toolbar */}
      <div className="h-10 bg-[#10121b] border-b border-white/[0.06] flex items-center justify-between px-3 z-10">
        {/* Connection info */}
        <div className="flex items-center space-x-2 text-xs">
          <TerminalIcon className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-slate-100">{session.title}</span>
          <span className="text-slate-400 font-mono text-[11px]">
            {session.username}@{session.hostname}:{session.port}
          </span>

          {session.status === 'connected' && (
            <span className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono shadow-sm shadow-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>ONLINE</span>
            </span>
          )}
          {session.status === 'connecting' && (
            <span className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
              <span>CONNECTING</span>
            </span>
          )}
          {session.status === 'error' && (
            <span className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[10px] font-mono">
              <AlertCircle className="w-3 h-3" />
              <span>FAILED</span>
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-1">
          {/* Theme Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowThemeMenu(!showThemeMenu);
              }}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-white/[0.04] hover:bg-white/[0.08] text-xs text-cyan-300 border border-cyan-500/20 transition-colors"
              title="Change Terminal Color Scheme"
            >
              <Palette className="w-3.5 h-3.5 text-pink-400" />
              <span className="hidden sm:inline">{TERMINAL_THEMES[selectedTheme]?.name}</span>
            </button>

            {showThemeMenu && (
              <div className="absolute right-0 top-8 z-50 w-56 max-h-80 overflow-y-auto py-1 bg-[#161a26] border border-white/[0.1] rounded-xl shadow-2xl text-xs font-medium">
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/[0.06]">
                  Select Color Scheme
                </div>
                {Object.entries(TERMINAL_THEMES).map(([key, item]) => (
                  <button
                    key={key}
                    onClick={() => handleSelectTheme(key)}
                    className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors ${
                      selectedTheme === key
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0 border border-black/40"
                        style={{ backgroundColor: item.badgeColor }}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>
                    {selectedTheme === key && <Check className="w-3.5 h-3.5 text-cyan-300 flex-shrink-0 ml-1.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-[1px] h-4 bg-white/[0.08] mx-1"></div>

          {/* Zoom controls */}
          <button
            onClick={() => changeFontSize(1)}
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
            title="Zoom In (Increase Font Size)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => changeFontSize(-1)}
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
            title="Zoom Out (Decrease Font Size)"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-white/[0.08] mx-1"></div>

          {/* Explicit Copy & Paste Buttons */}
          <button
            onClick={handleCopySelection}
            disabled={!hasSelection}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs transition-colors ${
              hasSelection
                ? 'bg-cyan-600/30 text-cyan-200 border border-cyan-500/40 hover:bg-cyan-600/40'
                : 'text-slate-500 hover:bg-white/[0.04] cursor-not-allowed'
            }`}
            title="Copy Selection (Ctrl+C)"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>

          <button
            onClick={handlePaste}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 hover:text-white border border-white/[0.08] text-xs transition-colors"
            title="Paste Clipboard (Ctrl+V)"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-pink-400" />
            <span>Paste</span>
          </button>

          <button
            onClick={handleClear}
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
            title="Clear Terminal Buffer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-white/[0.08] mx-1"></div>

          <button
            onClick={onReconnect}
            className="p-1.5 rounded hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
            title="Reconnect Session"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onOpenSftp}
            className="flex items-center space-x-1 px-3 py-1 rounded-md bg-gradient-to-r from-indigo-600/30 to-cyan-600/30 hover:from-indigo-600/50 hover:to-cyan-600/50 text-cyan-200 border border-cyan-500/30 text-xs font-medium transition-all shadow-sm"
            title="Switch to SFTP File Manager"
          >
            <FolderGit2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Files (SFTP)</span>
          </button>
        </div>
      </div>

      {/* Terminal Canvas */}
      <div
        ref={containerRef}
        onContextMenu={handleContextMenu}
        onMouseUp={handleMouseUp}
        className="flex-1 w-full h-full terminal-wrapper overflow-hidden"
      />

      {/* Toast Notification on Copy */}
      {copiedNotice && (
        <div className="absolute top-12 right-6 z-50 flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium shadow-xl animate-fade-in">
          <Check className="w-3.5 h-3.5" />
          <span>Copied to Clipboard!</span>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 w-44 py-1 bg-[#161a26] border border-white/[0.1] rounded-xl shadow-2xl text-xs font-medium text-slate-200"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleCopySelection}
            disabled={!hasSelection}
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors ${
              hasSelection
                ? 'hover:bg-cyan-600 hover:text-white text-slate-200'
                : 'text-slate-600 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">Ctrl+C</span>
          </button>

          <button
            onClick={handlePaste}
            className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-cyan-600 hover:text-white text-slate-200 text-left transition-colors"
          >
            <div className="flex items-center space-x-2">
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">Ctrl+V</span>
          </button>

          <div className="h-[1px] bg-white/[0.08] my-1"></div>

          <button
            onClick={handleSelectAll}
            className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-white/[0.08] text-slate-300 hover:text-white text-left transition-colors"
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Select All</span>
          </button>

          <button
            onClick={handleClear}
            className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-white/[0.08] text-slate-300 hover:text-white text-left transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Buffer</span>
          </button>

          <div className="h-[1px] bg-white/[0.08] my-1"></div>

          <button
            onClick={() => {
              onReconnect();
              setContextMenu(null);
            }}
            className="w-full flex items-center space-x-2 px-3 py-1.5 hover:bg-white/[0.08] text-slate-300 hover:text-white text-left transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reconnect</span>
          </button>
        </div>
      )}
    </div>
  );
};
