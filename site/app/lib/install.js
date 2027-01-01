// "Install as an app". Browsers that can do it hand us this event early on.
let offer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; dispatchEvent(new Event('can-install')); });
addEventListener('appinstalled', () => { offer = null; });
export const canInstall = () => !!offer;
export const installed = () => matchMedia('(display-mode: standalone)').matches;
export async function install() { const o = offer; offer = null; await o?.prompt(); }
