import React, { useEffect, useState } from 'react';
import { Compass, ImageOff, Loader2, Trash2, X } from 'lucide-react';
import type { BoardItem, Collection } from '../types/folio';
import { formatSimilarityPercent } from '../lib/similarity';

interface DetailLightboxProps {
  item: BoardItem | null;
  score: number | null;
  collections: Collection[];
  onClose: () => void;
  onFindSimilar: (item: BoardItem) => void;
  onUpdateItem: (
    item: BoardItem,
    updates: { title: string; body: string; collections: string[] }
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
}

export function DetailLightbox({
  item,
  score,
  collections,
  onClose,
  onFindSimilar,
  onUpdateItem,
  onDeleteItem,
}: DetailLightboxProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setBody(item.body);
    setSelectedCollections(item.collections);
    setConfirmDelete(false);
    setImgError(false);
    setErrorMsg(null);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, isSaving, onClose]);

  if (!item) return null;

  const hasChanges =
    title.trim() !== item.title ||
    body.trim() !== item.body ||
    JSON.stringify([...selectedCollections].sort()) !==
      JSON.stringify([...item.collections].sort());

  const toggleCollection = (id: string) => {
    setSelectedCollections((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onUpdateItem(item, {
        title: title.trim(),
        body: body.trim(),
        collections: selectedCollections,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsSaving(true);
    try {
      await onDeleteItem(item.id);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete item.');
      setIsSaving(false);
    }
  };

  const formattedDate = new Date(item.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title || 'Board item detail'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs md:p-8"
      onClick={onClose}
    >
      <div
        className="relative grid w-full max-w-5xl overflow-hidden rounded-2xl border border-[#E4DFD5] bg-[#FCFBF8] shadow-2xl max-h-[90vh] lg:grid-cols-[1.35fr_1fr]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close detail viewer"
          className="absolute top-4 right-4 z-10 rounded-lg border border-[#E4DFD5] bg-[#FCFBF8]/95 p-2 text-[#171614] transition-colors hover:bg-[#EFECE4]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Stage: Full Photo or Editorial Note */}
        <div className="flex items-center justify-center bg-[#EFECE4] p-6 md:p-8 overflow-y-auto max-h-[50vh] lg:max-h-[90vh]">
          {item.kind === 'photo' ? (
            item.imageUrl && !imgError ? (
              <img
                src={item.imageUrl}
                alt={item.title || 'Inspiring photograph'}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="max-h-[75vh] w-auto rounded-lg object-contain shadow-sm"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-center text-[#6E6A63]">
                <ImageOff className="h-8 w-8" />
                <p className="font-serif text-base text-[#171614]">{item.title}</p>
              </div>
            )
          ) : (
            <div className="w-full max-w-lg rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] p-8">
              {item.title && (
                <h3 className="font-serif text-2xl leading-snug text-[#171614]">
                  {item.title}
                </h3>
              )}
              <p
                className={`text-base leading-[1.7] text-[#171614]/90 whitespace-pre-line ${
                  item.title ? 'mt-4' : ''
                }`}
              >
                {item.body}
              </p>
            </div>
          )}
        </div>

        {/* Right Inspector: Metadata, Similarity Pivot & Editing */}
        <form
          onSubmit={handleSave}
          className="flex flex-col justify-between gap-6 overflow-y-auto p-6 md:p-8 max-h-[45vh] lg:max-h-[90vh]"
        >
          <div className="space-y-5 pr-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6A63]">
              <span>{item.kind === 'photo' ? 'Photograph' : 'Archival Note'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formattedDate}</span>
              {score !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-[#2563EB] tabular-nums">
                    {formatSimilarityPercent(score)}% match
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onFindSimilar(item);
                onClose();
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#171614] px-4 py-2.5 text-xs font-medium text-[#FCFBF8] transition-colors hover:bg-[#2563EB]"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Find visually & conceptually similar</span>
            </button>

            <div>
              <label
                htmlFor="detail-title"
                className="block text-xs font-medium text-[#6E6A63]"
              >
                Title
              </label>
              <input
                id="detail-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3.5 py-2 text-sm text-[#171614] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="detail-body"
                className="block text-xs font-medium text-[#6E6A63]"
              >
                {item.kind === 'photo' ? 'Notes & context' : 'Note text'}
              </label>
              <textarea
                id="detail-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3.5 py-2 text-sm leading-relaxed text-[#171614] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {collections.length > 0 && (
              <div>
                <span className="block text-xs font-medium text-[#6E6A63]">
                  Collections
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {collections.map((col) => {
                    const active = selectedCollections.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => toggleCollection(col.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'border-[#171614] bg-[#171614] text-[#FCFBF8]'
                            : 'border-[#E4DFD5] bg-[#F7F5F0] text-[#6E6A63] hover:text-[#171614]'
                        }`}
                      >
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {errorMsg}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DFD5] pt-4">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={isSaving}
                  className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isSaving}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-[#6E6A63] hover:text-[#171614]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#6E6A63] transition-colors hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}

            {hasChanges && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Updating</span>
                  </>
                ) : (
                  <span>Save changes</span>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
