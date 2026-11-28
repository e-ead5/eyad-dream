/** حفظ ملف على الجهاز: عبر المنصة المستضيفة إن وُجدت، وإلا برابط تنزيل عادي. */
export async function saveFile(filename, text) {
  const host = await window.claude?.use?.('downloads');
  if (host) {
    await host.save({ filename, data: text });
    return;
  }
  if (window.claude) throw new Error('unavailable');
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
