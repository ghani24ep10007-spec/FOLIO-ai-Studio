import React, { useEffect, useMemo, useState } from 'react';
import { Compass, ImageOff, Loader2, Sparkles } from 'lucide-react';
import type { BoardItem, Collection, ScoredBoardItem } from '../types/folio';
import { formatSimilarityPercent } from '../lib/similarity';

interface MasonryBoardProps {
  scoredItems: ScoredBoardItem[];
  collections: Collection[];
  isRankedSearch: boolean;
  isIndexing: boolean;
  onSelectItem: (item: BoardItem) => void;
  onFindSimilar: (item: BoardItem) => void;
  onResetFilters: () => void;
  onOpenCapture: () => void;
}

function getColumnCount(width: number): number {
  if (width >= 1280) return 4;
  if (width >= 960) return 3;
  if (width >= 600) return 2;
  return 1;
}

function estimateCardHeight(item: BoardItem): number {
  if (item.kind === 'photo') {
    const ratio = item.aspectRatio && item.aspectRatio > 0.2 ? item.aspectRatio : 1;
    const imageHeight = 280 / ratio;
    return imageHeight + 84;
  }
  const textLen = (item.title?.length ?? 0) + (item.body?.length ?? 0);
  return 140 + Math.min(220, Math.ceil(textLen / 34) * 22);
}

interface CardProps {
  entry: ScoredBoardItem;
  collectionMap: Map<string, Collection>;
  isRankedSearch: boolean;
  onSelectItem: (item: BoardItem) => void;
  onFindSimilar: (item: BoardItem) => void;
}

function PhotoCard({
  entry,
  collectionMap,
  isRankedSearch,
  onSelectItem,
  onFindSimilar,
}: CardProps) {
  const { item, score } = entry;
  const [imgError, setImgError] = useState(false);

  const collectionNames = item.collections
    .map((id) => collectionMap.get(id)?.name)
    .filter((n): n is string => Boolean(n));

  const handleSimilarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFindSimilar(item);
  };

  return (
    <article className="group rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] overflow-hidden transition-shadow duration-150 hover:shadow-md">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectItem(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectItem(item);
          }
        }}
        className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        <div
          className="relative w-full overflow-hidden bg-[#EFECE4]"
          style={{
            aspectRatio: item.aspectRatio ? `${item.aspectRatio}` : '4 / 3',
          }}
        >
          {item.imageUrl && !imgError ? (
            <img
              src={item.imageUrl}
              alt={item.title || 'Visual inspiration reference'}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#EFECE4] p-6 text-center text-[#6E6A63]">
              <ImageOff className="h-6 w-6" aria-hidden="true" />
              <span className="font-serif text-sm text-[#171614]">
                {item.title || 'Archived photograph'}
              </span>
            </div>
          )}

          {/* Subtle Scrim & Quick Action on Hover */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
          <div className="absolute right-3 bottom-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
            <button
              type="button"
              onClick={handleSimilarClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FCFBF8]/95 px-3 py-1.5 text-xs font-medium text-[#171614] shadow-sm backdrop-blur-xs whitespace-nowrap transition-colors hover:bg-[#2563EB] hover:text-[#FCFBF8]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Find similar</span>
            </button>
          </div>
        </div>

        <div className="p-4">
          <h2 className="font-serif text-[15px] font-normal leading-snug text-[#171614]">
            {item.title || 'Untitled photograph'}
          </h2>
          {item.body && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#6E6A63]">
              {item.body}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6A63]">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span>Photo</span>
              {collectionNames.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{collectionNames.slice(0, 2).join(' · ')}</span>
                </>
              )}
            </div>
            {isRankedSearch && score !== null && (
              <span className="font-mono text-[11px] font-medium text-[#2563EB] tabular-nums whitespace-nowrap shrink-0">
                {formatSimilarityPercent(score)}% match
              </span>
            )}
            {!item.embedding && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#6E6A63] whitespace-nowrap">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>Indexing</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function NoteCard({
  entry,
  collectionMap,
  isRankedSearch,
  onSelectItem,
  onFindSimilar,
}: CardProps) {
  const { item, score } = entry;
  const collectionNames = item.collections
    .map((id) => collectionMap.get(id)?.name)
    .filter((n): n is string => Boolean(n));

  const handleSimilarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFindSimilar(item);
  };

  return (
    <article className="group rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] p-5 transition-shadow duration-150 hover:shadow-md">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectItem(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectItem(item);
          }
        }}
        className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        {item.title && (
          <h2 className="font-serif text-lg font-normal leading-snug text-[#171614]">
            {item.title}
          </h2>
        )}
        <p
          className={`text-sm leading-[1.65] text-[#171614]/85 whitespace-pre-line ${
            item.title ? 'mt-2.5' : ''
          }`}
        >
          {item.body}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DFD5]/80 pt-3 text-xs text-[#6E6A63]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span>Note</span>
            {collectionNames.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{collectionNames.slice(0, 2).join(' · ')}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isRankedSearch && score !== null && (
              <span className="font-mono text-[11px] font-medium text-[#2563EB] tabular-nums whitespace-nowrap">
                {formatSimilarityPercent(score)}% match
              </span>
            )}
            <button
              type="button"
              onClick={handleSimilarClick}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6E6A63] whitespace-nowrap transition-colors hover:text-[#2563EB]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Similar</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function MasonryBoard({
  scoredItems,
  collections,
  isRankedSearch,
  isIndexing,
  onSelectItem,
  onFindSimilar,
  onResetFilters,
  onOpenCapture,
}: MasonryBoardProps) {
  const [columnCount, setColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : 4
  );

  useEffect(() => {
    const handleResize = () => {
      setColumnCount(getColumnCount(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const collectionMap = useMemo(() => {
    const map = new Map<string, Collection>();
    for (const c of collections) {
      map.set(c.id, c);
    }
    return map;
  }, [collections]);

  const columns = useMemo(() => {
    const cols: ScoredBoardItem[][] = Array.from(
      { length: columnCount },
      () => []
    );
    const heights = new Array<number>(columnCount).fill(0);

    for (const entry of scoredItems) {
      let shortestIdx = 0;
      for (let i = 1; i < columnCount; i++) {
        if (heights[i] < heights[shortestIdx]) {
          shortestIdx = i;
        }
      }
      cols[shortestIdx].push(entry);
      heights[shortestIdx] += estimateCardHeight(entry.item);
    }
    return cols;
  }, [scoredItems, columnCount]);

  if (scoredItems.length === 0) {
    return (
      <section className="mx-auto max-w-[1440px] px-6 py-16 md:px-10">
        <div className="mx-auto max-w-md rounded-xl border border-[#E4DFD5] bg-[#FCFBF8] p-8 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-[#6E6A63]" aria-hidden="true" />
          <h2 className="mt-3 font-serif text-xl text-[#171614]">
            No matching inspiration found
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6A63]">
            {isIndexing
              ? 'Embeddings are still indexing your board items. Try again in a moment or clear active filters.'
              : 'Try a broader mood description, clear your active collection filter, or add a new photo or note.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onResetFilters}
              className="rounded-lg border border-[#E4DFD5] px-4 py-2 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:bg-[#EFECE4]"
            >
              Reset filters
            </button>
            <button
              type="button"
              onClick={onOpenCapture}
              className="rounded-lg bg-[#171614] px-4 py-2 text-xs font-medium text-[#FCFBF8] whitespace-nowrap transition-colors hover:bg-[#2563EB]"
            >
              Add to Board
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-6 pb-16 md:px-10">
      <div
        className="grid gap-5 items-start"
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
        }}
      >
        {columns.map((colEntries, colIdx) => (
          <div key={colIdx} className="flex flex-col gap-5">
            {colEntries.map((entry) =>
              entry.item.kind === 'photo' ? (
                <PhotoCard
                  key={entry.item.id}
                  entry={entry}
                  collectionMap={collectionMap}
                  isRankedSearch={isRankedSearch}
                  onSelectItem={onSelectItem}
                  onFindSimilar={onFindSimilar}
                />
              ) : (
                <NoteCard
                  key={entry.item.id}
                  entry={entry}
                  collectionMap={collectionMap}
                  isRankedSearch={isRankedSearch}
                  onSelectItem={onSelectItem}
                  onFindSimilar={onFindSimilar}
                />
              )
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
