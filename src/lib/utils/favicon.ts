import { Images } from '@lucide/svelte';
import { mount, unmount } from 'svelte';

export function setLucideFavicon(): void {
  const host = document.createElement('div');
  host.style.display = 'none';
  document.body.append(host);

  const icon = mount(Images, {
    target: host,
    props: {
      size: 32,
      strokeWidth: 2,
    },
  });

  const svg = host.querySelector('svg');
  if (svg) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.style.color = '#0b63ce';
    const markup = svg.outerHTML;
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));

    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.append(link);
    }
    link.type = 'image/svg+xml';
    link.href = url;
  }

  void unmount(icon);
  host.remove();
}
