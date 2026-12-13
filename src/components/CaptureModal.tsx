import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import type { BoardItemKind, Collection } from '../types/folio';
import { prepareImageForStorageAndEmbed, type ProcessedImage } from '../lib/imageUtils';

interface CaptureModalProps {
  isOpen: boolean;
  initialFile: File | null;
  collections: Collection[];
  onClose: () => void;
  onSavePhoto: (data: {
    title: string;
    body: string;
    processed: ProcessedImage;
    collections: string[];
  }) => Promise<void>;
  onSaveNote: (data: {
    title: string;
    body: string;
    collections: string[];
  }) => Promise<void>;
}

export function CaptureModal({
  isOpen,
  initialFile,
  collections,
  onClose,
  onSavePhoto,
  onSaveNote,
}: CaptureModalProps) {
  const [kind, setKind] = useState<BoardItemKind>('photo');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [processedImage, setProcessedImage] = useState<ProcessedImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (initialFile) {
      setKind('photo');
      prepareImageForStorageAndEmbed(initialFile)
        .then((res) => {
          setProcessedImage(res);
          if (!title) {
            const cleanName = initialFile.name
              .replace(/\.[^.]+$/, '')
              .replace(/[-_]+/g, ' ');
            setTitle(cleanName);
          }
        })
        .catch((err) => {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load image.');
        });
    }
  }, [isOpen, initialFile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setBody('');
    setSelectedCollections([]);
    setProcessedImage(null);
    setErrorMsg(null);
  };

  const handleClose = () => {
    if (isSaving) return;
    resetForm();
    onClose();
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    try {
      const res = await prepareImageForStorageAndEmbed(file);
      setProcessedImage(res);
      if (!title.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        setTitle(cleanName);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const toggleCollection = (id: string) => {
    setSelectedCollections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (kind === 'photo') {
      if (!processedImage) {
        setErrorMsg('Choose or drop a photograph to add to your board.');
        return;
      }
      setIsSaving(true);
      try {
        await onSavePhoto({
          title: title.trim() || 'Untitled photograph',
          body: body.trim(),
          processed: processedImage,
          collections: selectedCollections,
        });
        resetForm();
        onClose();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to save photograph.'
        );
      } finally {
        setIsSaving(false);
      }
    } else {
      if (!body.trim()) {
        setErrorMsg('Write a note before saving to the library.');
        return;
      }
      setIsSaving(true);
      try {
        await onSaveNote({
          title: title.trim(),
          body: body.trim(),
          collections: selectedCollections,
        });
        resetForm();
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to save note.');
      } finally {
        setIsSaving(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="capture-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[#E4DFD5] bg-[#FCFBF8] p-6 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E4DFD5] pb-4">
          <h2
            id="capture-modal-title"
            className="font-serif text-xl font-normal text-[#171614]"
          >
            Add to Board
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#6E6A63] transition-colors hover:bg-[#EFECE4] hover:text-[#171614]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Format Segmented Control */}
        <div className="mt-5 flex items-center gap-1 rounded-lg bg-[#EFECE4] p-1 w-fit">
          <button
            type="button"
            onClick={() => {
              setKind('photo');
              setErrorMsg(null);
            }}
            className={`rounded-md px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              kind === 'photo'
                ? 'bg-[#FCFBF8] text-[#171614] shadow-xs'
                : 'text-[#6E6A63] hover:text-[#171614]'
            }`}
          >
            Upload Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('note');
              setErrorMsg(null);
            }}
            className={`rounded-md px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              kind === 'note'
                ? 'bg-[#FCFBF8] text-[#171614] shadow-xs'
                : 'text-[#6E6A63] hover:text-[#171614]'
            }`}
          >
            Quick Note
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {kind === 'photo' && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {processedImage ? (
                <div className="relative overflow-hidden rounded-xl border border-[#E4DFD5] bg-[#F7F5F0]">
                  <img
                    src={processedImage.dataUrl}
                    alt="Upload preview"
                    className="max-h-72 w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg bg-[#171614]/90 px-3 py-1.5 text-xs font-medium text-[#FCFBF8] hover:bg-[#2563EB]"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Replace photo</span>
                  </button>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      void handleFileSelected(file);
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
                    isDragging
                      ? 'border-[#2563EB] bg-[#2563EB]/5'
                      : 'border-[#E4DFD5] bg-[#F7F5F0] hover:border-[#171614]/40'
                  }`}
                >
                  <Upload className="h-6 w-6 text-[#6E6A63]" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-medium text-[#171614]">
                    Drop a photograph here, or browse files
                  </p>
                  <p className="mt-1 text-xs text-[#6E6A63]">
                    PNG, JPEG, or WebP · Indexed visually for similarity search
                  </p>
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="capture-title"
              className="block text-xs font-medium text-[#6E6A63]"
            >
              {kind === 'photo' ? 'Title (optional)' : 'Heading (optional)'}
            </label>
            <input
              id="capture-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'photo'
                  ? 'e.g., Late afternoon shadow on limestone'
                  : 'e.g., On negative space'
              }
              className="mt-1.5 w-full rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3.5 py-2 text-sm text-[#171614] placeholder:text-[#6E6A63]/70 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="capture-body"
              className="block text-xs font-medium text-[#6E6A63]"
            >
              {kind === 'photo' ? 'Context or mood note (optional)' : 'Note'}
            </label>
            <textarea
              id="capture-body"
              rows={kind === 'photo' ? 2 : 5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                kind === 'photo'
                  ? 'Capture what caught your eye—texture, light, or mood...'
                  : 'Write a fragment, quote, color note, or observation...'
              }
              className="mt-1.5 w-full rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3.5 py-2.5 text-sm leading-relaxed text-[#171614] placeholder:text-[#6E6A63]/70 focus:border-[#2563EB] focus:outline-none"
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
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#E4DFD5] pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSaving}
              className="rounded-lg border border-[#E4DFD5] px-4 py-2 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:bg-[#EFECE4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#171614] px-5 py-2 text-xs font-medium text-[#FCFBF8] whitespace-nowrap transition-colors hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving & indexing</span>
                </>
              ) : (
                <span>Save to Board</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
