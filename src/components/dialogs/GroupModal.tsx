import React, { useState, useEffect } from 'react';
import { Folder, X } from 'lucide-react';
import { ServerGroup } from '../../types';

interface GroupModalProps {
  isOpen: boolean;
  groupToEdit?: ServerGroup | null;
  onClose: () => void;
  onSave: (group: ServerGroup) => void;
  onDelete?: (groupId: string) => void;
}

const GROUP_COLORS = ['#818cf8', '#38bdf8', '#34d399', '#fbbf24', '#f87171', '#c084fc'];

export const GroupModal: React.FC<GroupModalProps> = ({
  isOpen,
  groupToEdit,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#818cf8');

  useEffect(() => {
    if (groupToEdit) {
      setName(groupToEdit.name);
      setColor(groupToEdit.color || '#818cf8');
    } else {
      setName('');
      setColor('#818cf8');
    }
  }, [groupToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSave({
      id: groupToEdit?.id || `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      color,
      createdAt: groupToEdit?.createdAt || new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-sm bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Folder className="w-5 h-5" style={{ color }} />
            <h2 className="text-base font-bold text-slate-100">
              {groupToEdit ? 'Edit Group' : 'New Server Group'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Group Name</label>
            <input
              type="text"
              required
              placeholder="e.g. HotShells Infrastructure"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Color</label>
            <div className="flex items-center space-x-2 pt-1">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                    color === c ? 'scale-110 border-white' : 'border-transparent opacity-75'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
            {groupToEdit && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Delete this group? (Servers inside will be moved to ungrouped)')) {
                    onDelete(groupToEdit.id);
                    onClose();
                  }
                }}
                className="text-rose-400 hover:text-rose-300 font-medium"
              >
                Delete Group
              </button>
            ) : (
              <div></div>
            )}

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
