// Only the configured HTTPS origin can be linked from the public export.
export function adminEntry(value?: string) {
  if (!value) return;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value || !/^[a-z0-9.-]+\.[a-z]+$/.test(url.hostname) || url.port)
    throw new Error("Set ADMIN_ORIGIN to an HTTPS origin without paths, credentials or a trailing slash.");
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Owner sign-in</title>' +
    '<a rel="noreferrer" href="' + url.origin + '/">Open portfolio editor</a></html>';
}
