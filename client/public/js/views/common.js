// Data shared by the tournament screens (pairings, standings, players, player card).
import { Tournaments, Rounds, Players } from '../api.js';

export async function loadTournament(id, { after } = {}) {
  const [t, data, players] = await Promise.all([
    Tournaments.get(id),
    Rounds.list(id, { standings: true, after }),
    Players.list(id),
  ]);
  const byId = {};
  for (const p of players) byId[p.id] = p;
  return { t, rounds: data.rounds || [], standings: data.standings || [], players, byId };
}

export const canManage = (ctx, t) => !!(ctx.user && (ctx.user.is_super || t.can_manage));
