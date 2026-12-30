/**
 * Hands a file to the person: the share sheet on phones that support it, otherwise a download.
 * Gives false if they closed the share sheet without choosing anything.
 */
export async function giveFile(
  name: string,
  contents: string | Blob,
  type: string,
): Promise<boolean> {
  const file = new File([contents], name, { type });
  const isTouch = matchMedia('(pointer: coarse)').matches;

  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      // Sharing failed for another reason, so fall back to a download.
    }
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}
