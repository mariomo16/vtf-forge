export interface PickFilesOptions {
  accept?: string;
  multiple?: boolean;
}

export function pickFiles(options: PickFilesOptions = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = options.multiple ?? true;
    if (options.accept) input.accept = options.accept;
    input.style.position = 'fixed';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    input.style.pointerEvents = 'none';

    let settled = false;
    const cleanup = (): void => {
      input.remove();
    };
    const finish = (files: File[]): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(files);
    };

    input.addEventListener('change', () => finish(Array.from(input.files ?? [])), { once: true });
    input.addEventListener('cancel', () => finish([]), { once: true });

    document.body.append(input);
    input.click();
  });
}
