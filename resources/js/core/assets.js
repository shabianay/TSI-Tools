/** URL aset statis di folder public/, aman untuk instalasi di subfolder. */
export function assetUrl(path) {
    const base = document.querySelector('meta[name="asset-base"]')?.content || '/';
    return new URL(path, base.endsWith('/') ? base : base + '/').href;
}
