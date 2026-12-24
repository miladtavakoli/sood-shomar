import { useEffect, useState } from 'react';

/** clipboard فقط روی HTTPS هست؛ روی HTTP از روش قدیمی مرورگر استفاده می‌شود. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState('');
  useEffect(() => setStatus(''), [text]);
  return (
    <button
      type="button"
      className="copy"
      aria-label={status || 'کپی نتیجه'}
      title="کپی نتیجه"
      onClick={async () => setStatus((await copyText(text)) ? 'کپی شد' : 'کپی نشد')}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
        <rect x="6" y="6" width="9.5" height="9.5" rx="2.5" />
        <path d="M12 6V4.5a2 2 0 0 0-2-2H4.5a2 2 0 0 0-2 2V10a2 2 0 0 0 2 2H6" />
      </svg>
      {status}
    </button>
  );
}
