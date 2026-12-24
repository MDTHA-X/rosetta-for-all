// client/src/services/roundService.js
// Every write names its tournament so arbiters (not only super admins) pass the server's permission check.
import { apiRequest, query } from './api';

export const RoundService = {
  // With standings, the server also returns the ranking (with every player's games) after afterRound,
  // or after the latest completed round.
  getByTournament: (tournamentId, includeStandings = false, afterRound = null) =>
    apiRequest(`/rounds${query({
      tournament_id: tournamentId,
      standings: includeStandings ? 'true' : undefined,
      after_round: afterRound || undefined,
    })}`),

  generate: (tournamentId) =>
    apiRequest('/rounds/generate', { method: 'POST', body: { tournament_id: tournamentId } }),

  complete: (tournamentId, roundId) =>
    apiRequest('/rounds/complete', { method: 'POST', body: { tournament_id: tournamentId, round_id: roundId } }),

  reopen: (tournamentId, roundId) =>
    apiRequest('/rounds/reopen', { method: 'POST', body: { tournament_id: tournamentId, round_id: roundId } }),

  deleteRound: (tournamentId, roundId) =>
    apiRequest(`/rounds/${roundId}${query({ tournament_id: tournamentId })}`, { method: 'DELETE' }),

  setPairingResult: (tournamentId, pairingId, result) =>
    apiRequest('/rounds/pairings/result', {
      method: 'POST',
      body: { tournament_id: tournamentId, pairing_id: pairingId, result },
    }),
};
