import React, { useState } from 'react';
import {
  KeyRound,
  Plus,
  Copy,
  Check,
  Trash2,
  Edit2,
  FolderOpen,
  Shield,
  Lock,
  Sparkles,
  FileInput,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { SSHKey } from '../../types';
import { tauriApi } from '@/lib/tauri-api';

interface KeyManagerViewProps {
  keys: SSHKey[];
  onRefresh: () => void;
}

export const KeyManagerView: React.FC<KeyManagerViewProps> = ({ keys, onRefresh }) => {
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Generate modal
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [genName, setGenName] = useState('');
  const [genType, setGenType] = useState<'ed25519' | 'rsa'>('ed25519');
  const [genBits, setGenBits] = useState(2048);
  const [genPassphrase, setGenPassphrase] = useState('');
  const [genLoading, setGenLoading] = useState(false);

  // Import modal
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importPrivKey, setImportPrivKey] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importError, setImportError] = useState('');
  const [importLoading, setImportLoading] = useState(false);

  // Edit modal
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [keyToEdit, setKeyToEdit] = useState<SSHKey | null>(null);
  const [editName, setEditName] = useState('');
  const [editPassphrase, setEditPassphrase] = useState('');

  const handleCopyPub = (key: SSHKey) => {
    tauriApi.copyToClipboard(key.publicKey);
    setCopiedKeyId(key.id);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleDelete = async (keyId: string) => {
    if (
      confirm(
        'Are you sure you want to delete this SSH key? Servers associated with it will need a new key.'
      )
    ) {
      await tauriApi.deleteKey(keyId);
      onRefresh();
    }
  };

  const handleBrowseKeyFile = async () => {
    try {
      const fileData = await tauriApi.browseKeyFile();
      if (fileData) {
        setImportPrivKey(fileData.content);
        if (!importName) {
          // Default key name based on filename (e.g. "id_rsa" -> "id_rsa key")
          setImportName(fileData.fileName.replace(/\.[^/.]+$/, '') + ' Key');
        }
      }
    } catch (err: any) {
      console.error('File browse error:', err);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genName.trim()) return;
    setGenLoading(true);
    try {
      const generated = await tauriApi.generateKey({
        type: genType,
        comment: genName.trim(),
        bits: genBits,
        passphrase: genPassphrase || undefined,
      });

      const newKey: SSHKey = {
        id: `key_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: genName.trim(),
        type: genType,
        publicKey: generated.publicKey,
        hasPassphrase: !!genPassphrase,
        createdAt: new Date().toISOString(),
      };

      await tauriApi.saveKey(newKey, generated.privateKey, genPassphrase || undefined);
      setIsGenerateOpen(false);
      setGenName('');
      setGenPassphrase('');
      onRefresh();
    } catch (err: any) {
      alert(`Key generation failed: ${err.message}`);
    } finally {
      setGenLoading(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importName.trim() || !importPrivKey.trim()) return;
    setImportError('');
    setImportLoading(true);

    try {
      // Validate key using enhanced parser
      const validResult = await tauriApi.validateKey({
        privateKey: importPrivKey,
        passphrase: importPassphrase || undefined,
      });

      if (!validResult.valid) {
        setImportError(validResult.error || 'Invalid private key format or incorrect passphrase');
        setImportLoading(false);
        return;
      }

      const typeStr = (validResult.type || 'ssh-key') as 'ed25519' | 'rsa' | 'ecdsa';
      const keyToSave = validResult.normalizedKey || importPrivKey;
      const pubKey = validResult.publicKey || `${typeStr} imported-key`;

      const newKey: SSHKey = {
        id: `key_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: importName.trim(),
        type: typeStr.includes('ed25519')
          ? 'ed25519'
          : typeStr.includes('ecdsa')
          ? 'ecdsa'
          : 'rsa',
        publicKey: pubKey,
        hasPassphrase: !!importPassphrase,
        createdAt: new Date().toISOString(),
      };

      await tauriApi.saveKey(newKey, keyToSave, importPassphrase || undefined);
      setIsImportOpen(false);
      setImportName('');
      setImportPrivKey('');
      setImportPassphrase('');
      onRefresh();
    } catch (err: any) {
      setImportError(err.message || 'Error importing key');
    } finally {
      setImportLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyToEdit || !editName.trim()) return;

    const updatedKey: SSHKey = {
      ...keyToEdit,
      name: editName.trim(),
      hasPassphrase: editPassphrase ? true : keyToEdit.hasPassphrase,
    };

    await tauriApi.saveKey(
      updatedKey,
      undefined,
      editPassphrase ? editPassphrase : undefined
    );
    setIsEditOpen(false);
    setKeyToEdit(null);
    onRefresh();
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#0f1117]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center space-x-2.5">
            <KeyRound className="w-5 h-5 text-emerald-400" />
            <span>SSH Key Management</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Store, generate, edit, and organize cryptographic keys protected by the OS keyring
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              setImportError('');
              setIsImportOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-200 text-xs font-medium transition-all"
          >
            <FileInput className="w-3.5 h-3.5 text-cyan-400" />
            <span>Import Key</span>
          </button>

          <button
            onClick={() => setIsGenerateOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-md shadow-emerald-600/30 transition-all active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Keypair</span>
          </button>
        </div>
      </div>

      {/* Keys List */}
      {keys.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.01] space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-200">No SSH Keys Stored</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Generate an Ed25519 or RSA keypair, or import an existing private key to enable seamless passwordless authentication.
            </p>
          </div>
          <div className="flex items-center justify-center space-x-3 pt-2">
            <button
              onClick={() => setIsGenerateOpen(true)}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shadow-lg shadow-emerald-600/20"
            >
              Generate New Keypair
            </button>
            <button
              onClick={() => {
                setImportError('');
                setIsImportOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 text-xs font-medium"
            >
              Import Existing Key
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {keys.map((key) => {
            const isCopied = copiedKeyId === key.id;
            return (
              <div
                key={key.id}
                className="glass-card rounded-xl p-4 border border-white/[0.08] hover:border-emerald-500/40 transition-all space-y-3 relative group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-100 text-sm">{key.name}</h3>
                      <div className="flex items-center space-x-2 mt-0.5">
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                          {key.type}
                        </span>
                        {key.hasPassphrase && (
                          <span className="flex items-center space-x-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300">
                            <Lock className="w-2.5 h-2.5" />
                            <span>Passphrase</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => {
                        setKeyToEdit(key);
                        setEditName(key.name);
                        setEditPassphrase('');
                        setIsEditOpen(true);
                      }}
                      className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                      title="Edit Key"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(key.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Delete Key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Public Key snippet */}
                <div className="p-2.5 rounded-lg bg-black/40 border border-white/[0.04] text-[11px] font-mono text-slate-400 break-all select-all flex items-start justify-between gap-2">
                  <span className="line-clamp-2">{key.publicKey}</span>
                  <button
                    onClick={() => handleCopyPub(key)}
                    className="p-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 shrink-0 transition-colors"
                    title="Copy Public Key"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span>Created {new Date(key.createdAt).toLocaleDateString()}</span>
                  <button
                    onClick={() => handleCopyPub(key)}
                    className="text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1"
                  >
                    {isCopied ? (
                      <span>Copied to Clipboard!</span>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Public Key</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GENERATE KEYPAIR MODAL */}
      {isGenerateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#161a26] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-bold text-slate-100">Generate New SSH Keypair</h2>
              </div>
              <button
                onClick={() => setIsGenerateOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerate} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Friendly Key Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HotShells Admin Key"
                  value={genName}
                  onChange={(e) => setGenName(e.target.value)}
                  autoFocus
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Algorithm</label>
                  <select
                    value={genType}
                    onChange={(e) => setGenType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/[0.08] text-slate-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="ed25519">Ed25519 (Recommended)</option>
                    <option value="rsa">RSA</option>
                  </select>
                </div>

                {genType === 'rsa' && (
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Key Size</label>
                    <select
                      value={genBits}
                      onChange={(e) => setGenBits(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/[0.08] text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={2048}>2048-bit</option>
                      <option value={4096}>4096-bit</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Passphrase (Optional)
                </label>
                <input
                  type="password"
                  placeholder="Enter optional passphrase"
                  value={genPassphrase}
                  onChange={(e) => setGenPassphrase(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px] leading-relaxed">
                The private key will be saved directly into the OS keyring secure storage.
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGenerateOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={genLoading}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium shadow-md shadow-emerald-600/30"
                >
                  {genLoading ? 'Generating...' : 'Generate & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMPORT KEY MODAL */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-lg bg-[#161a26] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileInput className="w-5 h-5 text-cyan-400" />
                <h2 className="text-base font-bold text-slate-100">Import Existing SSH Key</h2>
              </div>
              <button
                onClick={() => setIsImportOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleImport} className="space-y-4 text-xs">
              {importError && (
                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                  <span className="leading-relaxed">{importError}</span>
                </div>
              )}

              <div className="flex items-end space-x-2">
                <div className="flex-1">
                  <label className="block text-slate-300 font-medium mb-1">Key Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HotShells VPN Key"
                    value={importName}
                    onChange={(e) => setImportName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleBrowseKeyFile}
                  className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-cyan-300 flex items-center space-x-1.5 shrink-0 transition-colors"
                  title="Browse key file from disk"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Browse File...</span>
                </button>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Private Key (OpenSSH, PEM, or PuTTY format)
                </label>
                <textarea
                  required
                  rows={6}
                  placeholder="Paste private key content or click Browse File... above&#10;-----BEGIN OPENSSH PRIVATE KEY-----&#10;..."
                  value={importPrivKey}
                  onChange={(e) => setImportPrivKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/[0.08] font-mono text-[11px] text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Key Passphrase (if encrypted)
                </label>
                <input
                  type="password"
                  placeholder="Enter passphrase if key is encrypted"
                  value={importPassphrase}
                  onChange={(e) => setImportPassphrase(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsImportOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importLoading}
                  className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium shadow-md shadow-cyan-600/30"
                >
                  {importLoading ? 'Validating...' : 'Import Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT KEY MODAL */}
      {isEditOpen && keyToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#161a26] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Edit2 className="w-5 h-5 text-indigo-400" />
                <h2 className="text-base font-bold text-slate-100">Edit SSH Key</h2>
              </div>
              <button
                onClick={() => setIsEditOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Key Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Update Passphrase (Optional)
                </label>
                <input
                  type="password"
                  placeholder="Enter new passphrase or leave blank to keep unchanged"
                  value={editPassphrase}
                  onChange={(e) => setEditPassphrase(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="p-2.5 rounded-lg bg-black/40 border border-white/[0.04] text-[11px] font-mono text-slate-400">
                <span className="block text-slate-500 text-[10px]">PUBLIC KEY:</span>
                <span className="line-clamp-2 break-all">{keyToEdit.publicKey}</span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
