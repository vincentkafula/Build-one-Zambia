import { useState } from 'react';
import { Link } from 'react-router';
import { Play } from 'lucide-react';

/** YouTube addresses in every form become the player that saves nothing before someone presses play. */
export function privateVideoUrl(url: string) {
  const id = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|live\/|shorts\/|watch\?(?:.*&)?v=)|youtu\.be\/)([\w-]{6,})/)?.[1];
  if (!id) return url;
  const autoplay = /[?&]autoplay=1/.test(url) ? 'autoplay=1&' : '';
  return `https://www.youtube-nocookie.com/embed/${id}?${autoplay}rel=0`;
}

/** A video from another company. It loads only after the visitor asks for it. */
export function VideoEmbed({ src, title }: { src: string; title: string }) {
  const [asked, setAsked] = useState('');
  if (asked === src) return <iframe src={privateVideoUrl(src)} title={title} style={{ width: '100%', height: '100%', border: 'none' }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center" style={{ background: '#007F3D', color: '#fff' }}>
      <button type="button" onClick={() => setAsked(src)} className="inline-flex items-center gap-2 px-5 py-3 rounded-lg font-semibold" style={{ backgroundColor: '#dc2626' }}><Play size={18} />Show the video</button>
      <p className="text-sm max-w-sm">The video comes from another company, which may save cookies on your device. <Link to="/cookies" className="underline">Cookie Policy</Link></p>
    </div>
  );
}
