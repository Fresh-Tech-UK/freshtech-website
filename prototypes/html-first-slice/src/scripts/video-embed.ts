// Click-to-play video. The page ships a poster and a plain link to the video
// on YouTube, so nothing loads from YouTube until the visitor asks for it.
// With JavaScript the click swaps the cover for the privacy-enhanced player
// in place; without it (or on a modified click) the link opens YouTube.
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function embedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
}

export function enhanceVideoEmbeds(root: ParentNode = document): void {
  for (const frame of root.querySelectorAll<HTMLElement>('[data-video-embed]')) {
    const id = frame.dataset.youtubeId ?? '';
    const link = frame.querySelector<HTMLAnchorElement>('a.blog-video-cover');
    if (!VIDEO_ID.test(id) || !link) continue;
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const player = document.createElement('iframe');
      player.src = embedUrl(id);
      player.title = frame.dataset.videoTitle || 'Video';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.tabIndex = 0;
      frame.replaceChildren(player);
      player.focus();
    });
  }
}

if (typeof document !== 'undefined') enhanceVideoEmbeds();
