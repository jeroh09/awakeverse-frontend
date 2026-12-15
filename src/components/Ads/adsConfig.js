// src/components/Ads/adsConfig.js
// The Ad studio's switches and fixed settings, in one place.
//
// ADS_UI_ON  false = the app exactly as before: no Ads view, no menu item, nothing loaded.
//            true  = the server decides who sees Ads: GET /api/ads/available answers only for the
//            users on the server's ADS_USERS list (404 for everyone else, so they see no change).
//
// The sample adverts (adsFixtures.js) answer every Ads call in place of the server, but ONLY in a
// development build on localhost (npm start), never in a production build such as Vercel's
// (npm run build), whatever ADS_SAMPLES_ON_LOCALHOST says. The harness can ask for them with
// window.__ADS_SAMPLES__ = true, again only outside a production build.

export const ADS_UI_ON = true;
const ADS_SAMPLES_ON_LOCALHOST = true;

// Pure, so it can be tested: may the sample adverts answer in place of the server?
export function samplesAllowed({ nodeEnv, hostname, asked = false, wanted = ADS_SAMPLES_ON_LOCALHOST } = {}) {
  if (nodeEnv === 'production') return false;
  if (asked === true) return true;
  return !!wanted && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(hostname || ''));
}
const here = (() => {
  try { return { hostname: window.location.hostname, asked: window.__ADS_SAMPLES__ === true }; }
  catch (_) { return { hostname: '', asked: false }; }
})();
export const ADS_FIXTURES_ON = samplesAllowed({ nodeEnv: process.env.NODE_ENV, ...here });

// Your adverts shows this many cards at a time (4 across, 3 down), then "Load more".
export const ADS_PAGE_SIZE = 12;

// The Start cards' videos and posters, used when GET /api/ads/available gives no door_media
// (it does since backend step 7c; a door it leaves out falls back to this). Same shape as the
// server's: { video_url, poster_url }. The files live on Spaces (media handover).
const DOOR_CDN = 'https://awakeverse-blog.lon1.cdn.digitaloceanspaces.com/content/ads/doors';
export const DOOR_MEDIA = {
  idea: { video_url: `${DOOR_CDN}/ads-door-idea.mp4`, poster_url: `${DOOR_CDN}/ads-door-idea.jpg` },
  story: { video_url: `${DOOR_CDN}/ads-door-story.mp4`, poster_url: `${DOOR_CDN}/ads-door-story.jpg` },
  picture: { video_url: `${DOOR_CDN}/ads-door-picture.mp4`, poster_url: `${DOOR_CDN}/ads-door-picture.jpg` },
};
