// Balap Becak Turbo — constants: canvas, race, physics, colours.
export const VIEW = { width: 1280, height: 720 };
export const RACE = { laps: 3, racers: 4, countdownSeconds: 3 };
export const ROAD = { halfWidth: 52, curb: 8 };

// World control points of the kampung circuit (a closed loop, Catmull-Rom smoothed).
export const TRACK_POINTS = [
  [320, 420], [700, 230], [1250, 210], [1780, 290], [2120, 520],
  [2180, 920], [1980, 1260], [1480, 1360], [980, 1300], [580, 1400],
  [300, 1120], [230, 720],
];

export const CAR = {
  length: 46, width: 26,
  accel: 340, brake: 520, reverseMax: 120,
  maxSpeed: 430, turboMaxSpeed: 640, turboSeconds: 2.5,
  offroadMaxSpeed: 170, drag: 0.55, offroadDrag: 1.6,
  steer: 2.6, grip: 6.5,
};

export const COLORS = {
  grass: '#3f9e4d', grassDark: '#378f43', road: '#3a3f46', roadEdge: '#e8e4d8',
  curbRed: '#d43d2a', curbWhite: '#f5f2e8', line: '#f2c230',
  house: ['#e2725b', '#e8a94e', '#5b8dd9', '#9b6dd6', '#e86a92'],
  roof: ['#a63a2a', '#7a4a21', '#2f4d7a'],
  tree: '#1f7a33', treeDark: '#17652a',
  player: '#ff7a1a', rivals: ['#2f7fe0', '#22b573', '#9b59d0'],
  jamu: '#ffe14d', jamuBottle: '#7ed321',
  text: '#ffffff', panel: 'rgba(12, 24, 16, 0.78)',
};

export const PICKUPS = { jamu: 6, pothole: 10, chicken: 5 };
export const STEP = 1 / 60;
