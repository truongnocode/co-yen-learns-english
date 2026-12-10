import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import type { Grade6Exam } from '@/lib/grade6Exam';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const BARS = [.4, .8, .55, 1, .7, .35, .9, .6, .45, .75];

/** Quả cầu nghe. Giữ nguyên thẻ <audio> khi chuyển câu nên bài nghe không bị ngắt. */
export default function ExamAudio({ track, sectionId, startAt, hint }: { track: Grade6Exam['audio'][number]; sectionId: string; startAt?: number; hint?: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const ready = useRef(false);
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(track.duration || 0);
  // File dùng chung: sang mục nghe khác thì nhảy tới chỗ của mục đó, trừ khi đang phát dở.
  useEffect(() => {
    const player = audio.current;
    if (player && ready.current && startAt && player.paused) player.currentTime = startAt;
  }, [startAt]);
  const toggle = () => {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) { player.pause(); return; }
    const started = player.play();
    if (started && typeof started.catch === 'function') started.catch(() => { /* Lỗi tải được báo qua onError. */ });
  };
  const seek = (to: number) => { if (audio.current) { audio.current.currentTime = to; setTime(to); } };
  const end = Math.max(1, Math.floor(length));
  return <div className="listen ex-listen">
    <audio ref={audio} id={`track-${sectionId}`} aria-label={track.title} preload="metadata" src={track.src}
      onLoadedMetadata={event => {
        const player = event.currentTarget;
        ready.current = true;
        if (startAt) player.currentTime = startAt;
        if (Number.isFinite(player.duration) && player.duration > 0) setLength(player.duration);
        setTime(player.currentTime || 0);
      }}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onError={() => setError(true)}
      onPlay={event => { setPlaying(true); document.querySelectorAll('audio').forEach(player => { if (player !== event.currentTarget) player.pause(); }); }}
      onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <button type="button" className="orb" onClick={toggle} aria-label={playing ? `Tạm dừng ${track.title}` : `Phát ${track.title}`}>{playing ? <Pause className="ico" aria-hidden /> : <Play className="ico" aria-hidden />}</button>
    <div className="ex-listen__b">
      <div className={`eq ${playing ? 'eq--on' : ''}`} aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ '--h': h, animationDelay: `${i * -.13}s` } as CSSProperties} />)}</div>
      <b>{track.title} · <span className="num">{clock(time)} / {clock(length)}</span></b>
      <input type="range" className="ex-range" min={0} max={end} step={1} value={Math.min(Math.floor(time), end)} onChange={event => seek(Number(event.target.value))} aria-label={`Tua ${track.title}`} aria-valuetext={clock(time)} style={{ '--p': `${Math.min(100, time / end * 100)}%` } as CSSProperties} />
      <div className="ex-listen__f">
        {hint && <small>{hint}</small>}
        {!!startAt && <button type="button" className="txt" onClick={() => seek(startAt)}>Nghe từ đầu phần này</button>}
        <a className="txt" href={track.src} target="_blank" rel="noreferrer">{error ? 'Chưa phát được. Mở file nghe riêng' : 'Mở file nghe riêng'}</a>
      </div>
    </div>
  </div>;
}
