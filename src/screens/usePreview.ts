import { useEffect, useRef } from 'react';
import type { Song } from '../songs/catalog.ts';

/** Plays a song from its preview point. Stops when the component unmounts. */
export function usePreview(volume: number): (song: Song) => void {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => () => audioRef.current?.pause(), []);

  return (song) => {
    audioRef.current?.pause();
    const audio = new Audio(song.audioUrl);
    audio.volume = volume;
    audio.currentTime = song.previewStart;
    audioRef.current = audio;
    // Rejected when another song is picked before this one loads; nothing to do.
    audio.play().catch(() => {});
  };
}
