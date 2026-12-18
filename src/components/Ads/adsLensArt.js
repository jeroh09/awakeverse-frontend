// src/components/Ads/adsLensArt.js
// The colours of each look ("lens") on the idea door's Look step: three swatches per lens (keys as
// the server's lens catalogue). Copied from the old Film/adLensArt.js, which goes with the old Ad
// setup; nothing here imports it. A lens card shows the lens image once the set is in (lensImage);
// until then, or if an image fails, the swatches are the card's picture. Purely presentational.

export const LENS_SWATCH = {
  // an era
  dutch_golden_age: ['#2E2216', '#8C6A3F', '#D9C9A3'],
  elizabethan_theatre: ['#5B1A1A', '#C08A3E', '#EADBC2'],
  baroque_chiaroscuro: ['#0B0B0B', '#5C3B1E', '#E3B778'],
  edo_ukiyo_e: ['#1F3A5F', '#E8D9B5', '#C8553D'],
  mughal_miniature: ['#0F5257', '#B8322F', '#D8B04A'],
  art_deco_1920s: ['#111111', '#C9A227', '#2E4A3F'],
  cinema_1970s: ['#5A3A22', '#C27A3A', '#E7C38A'],
  neon_1980s: ['#1A0B2E', '#FF2E88', '#2DE2E6'],
  // a city
  lagos: ['#F2C14E', '#2A9D8F', '#E76F51'],
  tokyo: ['#0D1B2A', '#E63977', '#7BDFF2'],
  paris: ['#8EA4B8', '#D9CFC1', '#3D4F63'],
  mexico_city: ['#E4572E', '#F3A712', '#29335C'],
  marrakech: ['#B5532F', '#E9C46A', '#1D6A72'],
  mumbai: ['#3F6E8C', '#E9B44C', '#9BC1BC'],
  // a form
  fable: ['#2D4739', '#C9B37E', '#6B8F71'],
  heist: ['#1B1F3B', '#B0A8B9', '#E94F37'],
  nature_documentary: ['#2F5233', '#94B447', '#D5E5A3'],
  silent_film: ['#1A1A1A', '#7A7A7A', '#E6E1D3'],
  opera: ['#4A0E1E', '#B3122E', '#E8C468'],
  sports_commentary: ['#0B6E4F', '#F5F5F5', '#FA8334'],
  noir_mystery: ['#0E0E10', '#3A3D46', '#C9C3B5'],
  musical: ['#F72585', '#FFD60A', '#4361EE'],
  // a feeling
  wonder: ['#2B2D7C', '#8E90FF', '#FFE8A3'],
  nostalgia: ['#6B4226', '#D9A55B', '#F4E1C1'],
  quiet_confidence: ['#1C2833', '#AEB6BF', '#F2F3F4'],
  mischief: ['#7B2CBF', '#FF9F1C', '#2EC4B6'],
  triumph: ['#8C1C13', '#F2B134', '#1B3B6F'],
  calm: ['#5E8C8F', '#A9C5C8', '#E7EFEF'],
};

const FALLBACK = ['#243152', '#FFC43D', '#FF7A3D'];
export const lensSwatch = (key) => LENS_SWATCH[key] || FALLBACK;

// Lens cards are drawn, not pictured (owner, 15 Dec): the three colours as a soft gradient with a
// finish for the group. An era is a film frame (grain, a warm leak, a dark edge), a city is lights out
// of focus, a form is halftone print, a feeling is one soft glow and a beam. A group the catalogue
// adds later gets the film finish.
export const LENS_FINISH = { era: 'film', city: 'lights', form: 'print', feeling: 'beam' };
export const lensFinish = (groupKey) => LENS_FINISH[groupKey] || 'film';

// Lens pictures, either/or per card (owner, 15 Dec): put a 768 × 512 WebP named <lens_key>.webp in
// public/assets/film/ad-lenses/ and that card shows it; a card with no file keeps its drawn art (the
// drawing sits underneath, so a missing or broken file simply never covers it). No switch to flip.
// Pictures the server sends (`lens.image`) are not used unless LENS_SERVER_IMAGES is true.
export const LENS_IMAGE_DIR = '/assets/film/ad-lenses';
export const LENS_SERVER_IMAGES = false;
export const lensImage = (lens) => (!lens ? null
  : (LENS_SERVER_IMAGES && lens.image) || (lens.key ? `${LENS_IMAGE_DIR}/${lens.key}.webp` : null));
