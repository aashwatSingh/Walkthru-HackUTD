// The folder the app is served from: "/" on Vercel, "/walkthru-hackutd/" on GitHub Pages (npm run build:pages).
const BASE = import.meta.env.BASE_URL;

/** Address of a file in public/, written as "/seed/door.jpg". */
export const asset = (path) => BASE + path.slice(1);

/** This deployment's own address, with no trailing slash. */
export const SITE_URL = new URL(BASE, window.location.origin).href.replace(/\/$/, '');
