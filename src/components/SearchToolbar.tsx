import React, { useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { BoardItem, Collection, SearchState } from '../types/folio';
import { SUGGESTED_MOOD_PROMPTS } from '../data/starterData';

interface SearchToolbarProps {
  searchState: SearchState;
  isSearching: boolean;
  anchorItem: BoardItem | null;
  collections: Collection[];
  activeCollectionId: string | null;
  kindFilter: 'all' | 'photo' | 'note';
  totalItemsCount: number;
  visibleItemsCount: number;
  isCollectionsDrawerOpen: boolean;
  onToggleCollectionsDrawer: () => void;
  onTextSearch: (query: string) => void;
  onImageSearch: (file: File) => void;
  onClearSearch: () => void;
  onSelectCollection: (id: string | null) => void;
  onSelectKindFilter: (kind: 'all' | 'photo' | 'note') => void;
  onCreateCollection: (name: string, conceptPrompt?: string) => void;
  onDeleteCollection: (id: string) => void;
}

export function SearchToolbar({
  searchState,
  isSearching,
  anchorItem,
  collections,
  activeCollectionId,
  kindFilter,
  totalItemsCount,
  visibleItemsCount,
  isCollectionsDrawerOpen,
  onToggleCollectionsDrawer,
  onTextSearch,
  onImageSearch,
  onClearSearch,
  onSelectCollection,
  onSelectKindFilter,
  onCreateCollection,
  onDeleteCollection,
}: SearchToolbarProps) {
  const [draftQuery, setDraftQuery] = useState(searchState.queryText);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionConcept, setNewCollectionConcept] = useState('');
  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftQuery.trim();
    if (!trimmed) {
      onClearSearch();
      return;
    }
    onTextSearch(trimmed);
  };

  const handlePromptClick = (prompt: string) => {
    setDraftQuery(prompt);
    onTextSearch(prompt);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageSearch(file);
    }
    e.target.value = '';
  };

  const handleDropOnSearch = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onImageSearch(file);
    }
  };

  const handleCreateCollectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCollectionName.trim();
    if (!name) return;
    onCreateCollection(name, newCollectionConcept.trim() || undefined);
    setNewCollectionName('');
    setNewCollectionConcept('');
  };

  const hasActiveSearch = searchState.mode !== 'browse';

  return (
    <section
      aria-label="Search and collections"
      className="mx-auto max-w-[1440px] px-6 pt-8 pb-6 md:px-10"
    >
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#171614] text-balance md:text-[2.25rem] md:leading-[1.15]">
            Search your archive by mood, light, or visual resemblance.
          </h1>
        </div>
        <p className="text-xs text-[#6E6A63] tabular-nums whitespace-nowrap shrink-0">
          {visibleItemsCount} of {totalItemsCount} items
        </p>
      </div>

      {/* Unified Multimodal Search Bar */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingImage(true);
        }}
        onDragLeave={() => setIsDraggingImage(false)}
        onDrop={handleDropOnSearch}
        className={`relative flex flex-wrap items-center gap-2 rounded-xl border bg-[#FCFBF8] px-4 py-2.5 transition-colors duration-150 ${
          isDraggingImage
            ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
            : 'border-[#E4DFD5] focus-within:border-[#2563EB]'
        }`}
      >
        <Search
          className="h-4 w-4 shrink-0 text-[#6E6A63]"
          aria-hidden="true"
        />

        {searchState.mode === 'image' && searchState.queryImageUrl && (
          <div className="flex items-center gap-2 rounded-md border border-[#E4DFD5] bg-[#F7F5F0] py-1 pr-2 pl-1">
            <img
              src={searchState.queryImageUrl}
              alt="Reference query"
              className="h-7 w-7 rounded object-cover"
              referrerPolicy="no-referrer"
            />
            <span className="text-xs font-medium text-[#171614] whitespace-nowrap">
              Visual match
            </span>
          </div>
        )}

        <input
          type="text"
          value={draftQuery}
          onChange={(e) => setDraftQuery(e.target.value)}
          placeholder="Describe a mood, texture, color palette, or drop a reference photo..."
          aria-label="Search by mood, concept, or visual similarity"
          className="min-w-[200px] flex-1 bg-transparent py-1.5 text-sm text-[#171614] placeholder:text-[#6E6A63]/75 focus:outline-none"
        />

        <div className="flex items-center gap-2 shrink-0">
          {(draftQuery.length > 0 || hasActiveSearch) && (
            <button
              type="button"
              onClick={() => {
                setDraftQuery('');
                onClearSearch();
              }}
              aria-label="Clear search"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#6E6A63] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EFECE4] hover:text-[#171614]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isSearching}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3 text-xs font-medium text-[#171614] whitespace-nowrap shrink-0 transition-colors hover:border-[#171614]/30 hover:bg-[#EFECE4] disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Reference Photo</span>
          </button>

          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171614] px-4 text-xs font-medium text-[#FCFBF8] whitespace-nowrap shrink-0 transition-colors hover:bg-[#2563EB] disabled:opacity-60"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Matching</span>
              </>
            ) : (
              <span>Search</span>
            )}
          </button>
        </div>
      </form>

      {/* Quiet Editorial Mood Suggestions */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6E6A63]">
        <span className="shrink-0">Try a mood:</span>
        {SUGGESTED_MOOD_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handlePromptClick(prompt)}
            className="underline decoration-[#E4DFD5] underline-offset-4 transition-colors hover:text-[#171614] hover:decoration-[#2563EB] whitespace-nowrap"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Active Similarity Anchor Banner */}
      {searchState.mode === 'similar-item' && anchorItem && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            {anchorItem.kind === 'photo' && anchorItem.imageUrl ? (
              <img
                src={anchorItem.imageUrl}
                alt={anchorItem.title}
                className="h-11 w-11 shrink-0 rounded-lg object-cover border border-[#E4DFD5]"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] font-serif text-sm text-[#171614]">
                Aa
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs text-[#2563EB] font-medium">
                Showing visually and conceptually similar items
              </p>
              <p className="truncate text-sm font-medium text-[#171614]">
                {anchorItem.title || 'Untitled item'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DFD5] px-3 py-1.5 text-xs font-medium text-[#171614] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EFECE4]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exit similarity view</span>
          </button>
        </div>
      )}

      {/* Collections & Format Filter Strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DFD5] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCollection(null)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeCollectionId === null
                ? 'bg-[#171614] text-[#FCFBF8]'
                : 'text-[#6E6A63] hover:bg-[#EFECE4] hover:text-[#171614]'
            }`}
          >
            All Collections
          </button>

          {collections.map((col) => {
            const active = activeCollectionId === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => onSelectCollection(col.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#171614] text-[#FCFBF8]'
                    : 'text-[#6E6A63] hover:bg-[#EFECE4] hover:text-[#171614]'
                }`}
              >
                {col.name}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onToggleCollectionsDrawer}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#2563EB] whitespace-nowrap shrink-0 transition-colors hover:bg-[#2563EB]/8"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isCollectionsDrawerOpen ? 'Hide manager' : 'Manage'}</span>
          </button>
        </div>

        {/* Segmented Format Filter */}
        <div
          role="group"
          aria-label="Filter by format"
          className="flex items-center gap-1 rounded-lg bg-[#EFECE4] p-1 shrink-0"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'photo', label: 'Photos' },
              { id: 'note', label: 'Notes' },
            ] as const
          ).map((tab) => {
            const active = kindFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectKindFilter(tab.id)}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#FCFBF8] text-[#171614] shadow-xs'
                    : 'text-[#6E6A63] hover:text-[#171614]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Collection Manager */}
      {isCollectionsDrawerOpen && (
        <div className="mt-4 rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <form
              onSubmit={handleCreateCollectionSubmit}
              className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="New collection name (e.g., Film Stills)"
                className="rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3 py-2 text-xs text-[#171614] placeholder:text-[#6E6A63]/75 focus:border-[#2563EB] focus:outline-none sm:w-56"
              />
              <input
                type="text"
                value={newCollectionConcept}
                onChange={(e) => setNewCollectionConcept(e.target.value)}
                placeholder="Optional mood description for smart matching"
                className="flex-1 rounded-lg border border-[#E4DFD5] bg-[#F7F5F0] px-3 py-2 text-xs text-[#171614] placeholder:text-[#6E6A63]/75 focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#171614] px-3.5 py-2 text-xs font-medium text-[#FCFBF8] whitespace-nowrap shrink-0 transition-colors hover:bg-[#2563EB]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create Collection</span>
              </button>
            </form>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4DFD5] pt-3 text-xs text-[#6E6A63]">
            {collections.map((col) => (
              <div key={col.id} className="flex items-center gap-2">
                <span className="font-medium text-[#171614]">{col.name}</span>
                <span>·</span>
                <span>{col.kind === 'smart' ? 'Smart mood' : 'Custom'}</span>
                {col.kind === 'custom' && (
                  <button
                    type="button"
                    onClick={() => onDeleteCollection(col.id)}
                    aria-label={`Delete collection ${col.name}`}
                    className="text-[#6E6A63] hover:text-red-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
