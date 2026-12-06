// Ground-line + scale map for the film. Figures are authored by FEET position (where they
// stand on the plate floor) and by body height.
// IMPORTANT: the render plane is 1280x720 (the 1920x1080 output is 1.5x). Feet lines and
// body heights below are in PLANE units — authoring them in 1080 units silently pushes
// figures off the frame and the picture gate then reports "absent, outside its region".
const GROUND = {
  'p-corridor-ledge': 466,
  'p-law-book': 460,
  'p-law-page': 470,
  'p-throne-side': 462,
  'p-chateau-build': 440,
  'p-salon': 468,
  'p-palace-dusk': 428,
  'p-garden-party': 440,
  'p-court-medallion': 462,
  'p-night-corridor': 466,
  'p-cell': 462,
  'p-business-chart': 466,
  'p-gallery-records': 466,
  'p-study': 460,
  'p-throne-hall-day': 466,
  'p-cell-door': 466,
  'p-warning-wall': 470,
};

export const ground = id => GROUND[id] ?? 466;

export const H = {
  heroMid: 250, heroWide: 190, heroClose: 268,
  king: 275, kingClose: 290,
  guard: 285,
  courtier: 235,
  prisoner: 225,
};
