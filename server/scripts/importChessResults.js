// server/scripts/importChessResults.js
// Imports full real tournament datasets scraped from chess-results.com
// (tnr1466538: 6th JU Intra-University Rated Chess Tournament 2026,
//  tnr1560195: ULAB FIDE Open Rapid Rating Chess Tournament 2026)
// stored in server/scripts/data/chessresults_real.json.
//
// Usage:
//   NODE_ENV=test node scripts/importChessResults.js      # SQLite (server/database.sqlite)
//   DB_DRIVER=mysql node scripts/importChessResults.js    # MySQL

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const initDb = require('./initDb');
const Tournament = require('../models/Tournament');
const Player = require('../models/Player');
const Round = require('../models/Round');
const Pairing = require('../models/Pairing');
const { computeStandings } = require('../services/scoringEngine');

const DATA_PATH = path.join(__dirname, 'data', 'chessresults_real.json');

const EVENT_TIMESTAMPS = {
  // Ordered newest first so Tournament.findAll() (ORDER BY created_at DESC) puts 6th JU Intra on top
  '6th-ju-intra-2026': Math.floor(new Date('2026-12-28T12:00:00+06:00').getTime() / 1000),
  'ulab-fide-open-2026': Math.floor(new Date('2026-12-11T09:00:00+06:00').getTime() / 1000),
};

async function importTournament(entry, adminId, fallbackTs) {
  const createdAt = entry.created_at || EVENT_TIMESTAMPS[entry.slug] || fallbackTs;
  await db.query(
    `INSERT INTO tournaments (slug, name, type, time_control, rounds_count, default_rating, status, admin_id, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      entry.slug,
      entry.name,
      entry.type,
      entry.time_control,
      entry.rounds_count,
      entry.status || 'completed',
      adminId,
      createdAt,
    ]
  );

  const tournament = await Tournament.findBySlug(entry.slug);
  const idByNo = {};
  const insertedPlayers = [];
  const usedNames = new Set();

  for (const p of entry.players) {
    let uniqueName = (p.name || `Player ${p.no}`).trim();
    if (usedNames.has(uniqueName)) {
      uniqueName = `${uniqueName} (#${p.no})`;
    }
    usedNames.add(uniqueName);

    const created = await Player.create({
      tournament_id: tournament.id,
      name: uniqueName,
      title: p.title || '',
      sex: p.sex === 'w' ? 'F' : (p.sex || ''),
      batch: p.batch || '',
      rating: Number.isFinite(Number(p.rating)) ? Number(p.rating) : 0,
    });
    idByNo[p.no] = created.id;
    insertedPlayers.push(created);
  }

  let pairingCount = 0;
  for (const r of entry.rounds) {
    const createdRound = await Round.create({
      tournament_id: tournament.id,
      number: r.number,
      status: r.status || 'completed',
    });

    for (const g of r.pairings) {
      if (g.is_bye) {
        const byeForId = idByNo[g.bye_no];
        if (!byeForId) {
          throw new Error(`Missing bye player No.${g.bye_no} in ${entry.slug} R${r.number}`);
        }
        await Pairing.create({
          round_id: createdRound.id,
          board: g.board,
          white_id: null,
          black_id: null,
          is_bye: 1,
          bye_for_id: byeForId,
        });
      } else {
        const whiteId = idByNo[g.white_no];
        const blackId = idByNo[g.black_no];
        if (!whiteId || !blackId) {
          throw new Error(
            `Missing pairing player (${g.white_no} vs ${g.black_no}) in ${entry.slug} R${r.number} B${g.board}`
          );
        }
        const createdPairing = await Pairing.create({
          round_id: createdRound.id,
          board: g.board,
          white_id: whiteId,
          black_id: blackId,
          is_bye: 0,
          bye_for_id: null,
        });
        if (g.result) {
          await Pairing.updateResult(createdPairing.id, g.result);
        }
      }
      pairingCount += 1;
    }
  }

  const games = await Pairing.getGamesForTournament(tournament.id, { completedOnly: true });
  const standings = computeStandings(insertedPlayers, games);
  const top3 = standings.slice(0, 3).map((s, idx) => `#${idx + 1} ${s.name} (${s.score})`).join(' | ');
  console.log(
    `[Import] "${entry.name}" (tnr${entry.tnr_id}, id=${tournament.id}): ` +
    `${insertedPlayers.length} players, ${entry.rounds.length} rounds, ${pairingCount} pairings | ${top3}`
  );
}

async function runImport() {
  if (!fs.existsSync(DATA_PATH)) {
    throw new Error(`Dataset not found at ${DATA_PATH}`);
  }
  const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

  await initDb();
  await db.query('DELETE FROM tournaments');

  const superAdmin = await db.fetch('SELECT id FROM admins WHERE is_super = 1 ORDER BY id ASC LIMIT 1');
  const adminId = superAdmin?.id || null;
  const nowTs = Math.floor(Date.now() / 1000);

  for (let i = 0; i < dataset.length; i++) {
    await importTournament(dataset[i], adminId, nowTs - (dataset.length - 1 - i) * 86400);
  }

  const totals = await db.fetch(
    'SELECT (SELECT COUNT(*) FROM tournaments) AS t, (SELECT COUNT(*) FROM players) AS p, (SELECT COUNT(*) FROM rounds) AS r, (SELECT COUNT(*) FROM pairings) AS g'
  );
  console.log(
    `[Import] Complete! Totals -> Tournaments: ${totals.t}, Players: ${totals.p}, Rounds: ${totals.r}, Pairings: ${totals.g}`
  );
}

runImport()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Import] Fatal error:', err);
    process.exit(1);
  });
