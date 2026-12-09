import type { Video } from '@stretchmate/content';
import { useEffect } from 'react';
import { ro } from '../i18n/ro';
import { Button } from './ui';

export function videoEmbedUrl(video: Video): string {
  const params = new URLSearchParams({
    start: String(video.start),
    end: String(video.end),
    rel: '0',
    playsinline: '1',
    modestbranding: '1',
  });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?${params}`;
}

// Rendered only while open, so the iframe is created on open and destroyed on close.
export function VideoModal({
  video,
  title,
  onClose,
  onStart,
}: {
  video: Video;
  title: string;
  onClose: () => void;
  onStart?: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <span className="font-semibold">{title}</span>
          <button onClick={onClose} aria-label={ro.card.closeVideo} className="flex size-11 items-center justify-center rounded-full text-xl text-muted hover:bg-surface">
            <span aria-hidden>✕</span>
          </button>
        </div>
        <div className="aspect-video w-full overflow-hidden rounded-2xl bg-surface">
          <iframe
            src={videoEmbedUrl(video)}
            title={title}
            className="h-full w-full"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        {onStart && <Button onClick={onStart}>{ro.card.start}</Button>}
      </div>
    </div>
  );
}
