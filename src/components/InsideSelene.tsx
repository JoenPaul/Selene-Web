import { useEffect, useRef, useState } from "react";
import { MdClose } from "react-icons/md";
import { SHOWCASE_CLIPS, type ShowcaseClip } from "../config/content";

function ClipPhone({
  clip,
  onOpen,
  reducedMotion,
}: {
  clip: ShowcaseClip;
  onOpen: (clip: ShowcaseClip) => void;
  reducedMotion: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !document.hidden) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(video);

    const onVis = () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reducedMotion]);

  return (
    <div className="clip-column" data-reveal>
      <button
        type="button"
        className={`clip-phone ${clip.featured ? "is-featured" : ""}`}
        onClick={() => onOpen(clip)}
        aria-label={`Open ${clip.title} clip`}
      >
        {reducedMotion ? (
          <img
            className="clip-video"
            src={`/clips/${clip.id}.jpg`}
            alt={`${clip.title} preview`}
            loading="lazy"
          />
        ) : (
          <video
            ref={videoRef}
            className="clip-video"
            src={`/clips/${clip.id}.mp4`}
            poster={`/clips/${clip.id}.jpg`}
            muted
            loop
            playsInline
            preload="metadata"
          />
        )}
      </button>
      <div className="clip-caption">
        <strong>{clip.title}</strong>
        <span>{clip.caption}</span>
      </div>
    </div>
  );
}

export function InsideSelene() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<ShowcaseClip | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const openClip = (clip: ShowcaseClip) => {
    setSelected(clip);
    dialogRef.current?.showModal();
  };

  return (
    <section id="explore" className="section section-alt">
      <div className="wrap">
        <div className="section-head" data-reveal>
          <span className="eyebrow is-cyan">FIVE-TAB ARCHITECTURE</span>
          <h2>Inside Selene</h2>
          <p>
            Real Android screen recordings — autoplay muted inside each phone
            frame. Tap any clip to inspect full-size with playback controls.
          </p>
        </div>

        <div className="clips-grid">
          {SHOWCASE_CLIPS.map((clip) => (
            <ClipPhone
              key={clip.id}
              clip={clip}
              onOpen={openClip}
              reducedMotion={reducedMotion}
            />
          ))}
        </div>

        <dialog
          ref={dialogRef}
          className="selene-dialog"
          aria-label={selected?.title ?? "Clip preview"}
          onClick={(e) => {
            if (e.target === dialogRef.current) dialogRef.current.close();
          }}
          onClose={() => setSelected(null)}
        >
          {selected && (
            <div className="dialog-body">
              <div className="dialog-head">
                <div>
                  <strong>{selected.title}</strong>
                  <span>{selected.caption}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  aria-label="Close preview"
                  onClick={() => dialogRef.current?.close()}
                >
                  <MdClose size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="dialog-stage">
                <video
                  className="dialog-video"
                  src={`/clips/${selected.id}.mp4`}
                  poster={`/clips/${selected.id}.jpg`}
                  controls
                  autoPlay
                  loop
                  playsInline
                />
              </div>
            </div>
          )}
        </dialog>
      </div>
    </section>
  );
}
