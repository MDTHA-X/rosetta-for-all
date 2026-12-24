// client/src/services/playerService.js
// Every write names its tournament so arbiters (not only super admins) pass the server's permission check.
import { apiRequest, query } from './api';

export const PlayerService = {
  getByTournament: (tournamentId) => apiRequest(`/players${query({ tournament_id: tournamentId })}`),

  create: (tournamentId, playerData) =>
    apiRequest('/players', { method: 'POST', body: { ...playerData, tournament_id: tournamentId } }),

  update: (tournamentId, id, playerData) =>
    apiRequest(`/players/${id}`, { method: 'PUT', body: { ...playerData, tournament_id: tournamentId } }),

  delete: (tournamentId, id) =>
    apiRequest(`/players/${id}${query({ tournament_id: tournamentId })}`, { method: 'DELETE' }),
};
