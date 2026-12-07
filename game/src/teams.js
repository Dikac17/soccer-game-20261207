// The two squads: six original players a side, each with a shirt number,
// a role and a formation anchor. No real club, no real player: the names
// are invented for this game.

import { FORMATION, PITCH, TEAMS } from './config.js';

const HOME_SQUAD = [
  { number: 1, name: 'Raka', role: 'GK' },
  { number: 4, name: 'Bimo', role: 'DF' },
  { number: 5, name: 'Sinta', role: 'DF' },
  { number: 8, name: 'Dewi', role: 'MF' },
  { number: 10, name: 'Arka', role: 'MF' },
  { number: 9, name: 'Nara', role: 'FW' },
];

const AWAY_SQUAD = [
  { number: 1, name: 'Tomas', role: 'GK' },
  { number: 3, name: 'Elif', role: 'DF' },
  { number: 6, name: 'Maro', role: 'DF' },
  { number: 7, name: 'Lena', role: 'MF' },
  { number: 11, name: 'Kito', role: 'MF' },
  { number: 9, name: 'Vera', role: 'FW' },
];

/**
 * Build one team's players for a kick-off. Anchors are fractions of the
 * pitch measured from the team's own goal; the away side is mirrored so
 * both teams face the goal they attack.
 */
export function buildTeam(teamKey, squad) {
  const team = TEAMS[teamKey];
  return squad.map((member, index) => {
    const anchor = FORMATION[index];
    const fx = team.attack === 1 ? anchor.x : 1 - anchor.x;
    return {
      team: teamKey,
      number: member.number,
      name: member.name,
      role: member.role,
      x: PITCH.x + fx * PITCH.width,
      y: PITCH.y + anchor.y * PITCH.height,
      homeX: PITCH.x + fx * PITCH.width,
      homeY: PITCH.y + anchor.y * PITCH.height,
      vx: 0,
      vy: 0,
      stamina: 100,
      kickTimer: 0,
      hasBall: false,
    };
  });
}

/** Fresh squads for both teams, at their kick-off spots. */
export function buildSquads() {
  return {
    home: buildTeam('home', HOME_SQUAD),
    away: buildTeam('away', AWAY_SQUAD),
  };
}
