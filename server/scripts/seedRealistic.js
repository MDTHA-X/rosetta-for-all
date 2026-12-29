// server/scripts/seedRealistic.js
// Seeds realistic Bangladeshi university & FIDE Open tournaments (~113 players total)
// using the real Dutch Swiss pairingEngine and scoringEngine.
//
// Usage:
//   NODE_ENV=test node scripts/seedRealistic.js          # SQLite (server/database.sqlite)
//   DB_DRIVER=mysql node scripts/seedRealistic.js        # MySQL

require('dotenv').config();
const db = require('../config/db');
const initDb = require('./initDb');
const Tournament = require('../models/Tournament');
const Player = require('../models/Player');
const Round = require('../models/Round');
const Pairing = require('../models/Pairing');
const { pairRound } = require('../services/pairingEngine');
const { computeStandings } = require('../services/scoringEngine');

// Deterministic PRNG so results are reproducible and realistic across runs
function makeRng(seed = 20261228) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function simulateResult(whiteRating, blackRating, rng) {
  // Elo expected score with slight White first-move advantage (+25 Elo)
  const diff = (blackRating - (whiteRating + 25)) / 400;
  const expectedWhite = 1 / (1 + Math.pow(10, diff));
  const ratingGap = Math.abs(whiteRating - blackRating);
  // Higher-rated close games draw more often; large mismatches rarely draw
  const drawProb = ratingGap < 80 ? 0.24 : ratingGap < 180 ? 0.16 : 0.08;
  const winWhiteProb = Math.max(0.04, expectedWhite - drawProb / 2);
  const roll = rng();
  if (roll < winWhiteProb) return '1-0';
  if (roll < winWhiteProb + drawProb) return '1/2';
  return '0-1';
}

const ULAB_PLAYERS = [
  { name: 'Swarnavo Choudhury', title: 'CM', sex: 'M', batch: 'Dhaka', rating: 2064 },
  { name: 'Hrishin Talukder', title: '', sex: 'M', batch: 'BRACU', rating: 2021 },
  { name: 'Golam Mostafa Bhuiyan', title: '', sex: 'M', batch: 'Dhaka', rating: 1985 },
  { name: 'Md. Mehedi Hasan', title: '', sex: 'M', batch: 'DU', rating: 1950 },
  { name: 'Tahmidul Haque', title: '', sex: 'M', batch: 'ULAB', rating: 1938 },
  { name: 'Sk. Nasir Ahmed', title: 'FM', sex: 'M', batch: 'Narayanganj', rating: 2092 },
  { name: 'Noshin Anjum', title: 'WFM', sex: 'F', batch: 'NSU', rating: 2010 },
  { name: 'Sadnan Hasan Dihan', title: 'CM', sex: 'M', batch: 'JU', rating: 2105 },
  { name: 'Tasin Tajwar', title: '', sex: 'M', batch: 'BUET', rating: 1918 },
  { name: 'Ananta Choudhury', title: '', sex: 'M', batch: 'IUT', rating: 1894 },
  { name: 'Muhtadi Tajwar Nasif', title: '', sex: 'M', batch: 'DU', rating: 1876 },
  { name: 'Sajidul Islam Sifat', title: '', sex: 'M', batch: 'ULAB', rating: 1852 },
  { name: 'Wadifa Ahmed', title: 'WCM', sex: 'F', batch: 'DU', rating: 1844 },
  { name: 'Rafiqul Islam Roni', title: '', sex: 'M', batch: 'Dhaka', rating: 1825 },
  { name: 'Kazi Zarin Tasnim', title: 'WCM', sex: 'F', batch: 'BRACU', rating: 1808 },
  { name: 'Tanvir Alam Chowdhury', title: '', sex: 'M', batch: 'NSU', rating: 1790 },
  { name: 'Faisal Mahmud Akash', title: '', sex: 'M', batch: 'BUET', rating: 1774 },
  { name: 'Mashrur Ahmed', title: '', sex: 'M', batch: 'ULAB', rating: 1756 },
  { name: 'Nabila Rahman', title: '', sex: 'F', batch: 'JU', rating: 1738 },
  { name: 'Shahriar Kabir Niloy', title: '', sex: 'M', batch: 'AIUB', rating: 1720 },
  { name: 'Zahin Abrar', title: '', sex: 'M', batch: 'BRACU', rating: 1705 },
  { name: 'Farhan Sadik', title: '', sex: 'M', batch: 'EWU', rating: 1692 },
  { name: 'Rashedul Hasan', title: '', sex: 'M', batch: 'Savar', rating: 1678 },
  { name: 'Nafis Fuad', title: '', sex: 'M', batch: 'ULAB', rating: 1660 },
  { name: 'Tabassum Tarannum', title: '', sex: 'F', batch: 'DU', rating: 1645 },
  { name: 'Sabbir Hossain', title: '', sex: 'M', batch: 'Daffodil', rating: 1632 },
  { name: 'Abrar Jawad', title: '', sex: 'M', batch: 'BUET', rating: 1618 },
  { name: 'Mahmudul Hasan Shawon', title: '', sex: 'M', batch: 'JU', rating: 1604 },
  { name: 'Iftekharul Alam', title: '', sex: 'M', batch: 'ULAB', rating: 1590 },
  { name: 'Samiha Tabassum', title: '', sex: 'F', batch: 'NSU', rating: 1575 },
  { name: 'Riyadul Islam', title: '', sex: 'M', batch: 'Dhaka', rating: 1562 },
  { name: 'Ashraful Haque', title: '', sex: 'M', batch: 'AIUB', rating: 1548 },
  { name: 'Shafqat Karim', title: '', sex: 'M', batch: 'BRACU', rating: 1530 },
  { name: 'Nayeem Uddin', title: '', sex: 'M', batch: 'ULAB', rating: 1515 },
  { name: 'Tasnimul Bari', title: '', sex: 'M', batch: 'DU', rating: 1502 },
  { name: 'Fariha Sultana', title: '', sex: 'F', batch: 'JU', rating: 1488 },
  { name: 'Hasibul Islam', title: '', sex: 'M', batch: 'EWU', rating: 1470 },
  { name: 'Adnan Sami', title: '', sex: 'M', batch: 'ULAB', rating: 1455 },
  { name: 'Miraz Hossain', title: '', sex: 'M', batch: 'Dhaka', rating: 1440 },
  { name: 'Arafat Rahman', title: '', sex: 'M', batch: 'UIU', rating: 1425 },
  { name: 'Maliha Mahbub', title: '', sex: 'F', batch: 'BRACU', rating: 1408 },
  { name: 'Sakib Al Mahmud', title: '', sex: 'M', batch: 'ULAB', rating: 1392 },
  { name: 'Imran Hossain', title: '', sex: 'M', batch: 'IUB', rating: 1376 },
  { name: 'Tanjila Akter', title: '', sex: 'F', batch: 'DU', rating: 1360 },
  { name: 'Sohanur Rahman', title: '', sex: 'M', batch: 'ULAB', rating: 1345 },
  { name: 'Rakibul Hasan', title: '', sex: 'M', batch: 'SUST', rating: 1320 },
  { name: 'Yeasin Arafat', title: '', sex: 'M', batch: 'ULAB', rating: 1295 },
  { name: 'Nusrat Jahan', title: '', sex: 'F', batch: 'NSU', rating: 1270 },
];

const JU_INTRA_PLAYERS = [
  { name: 'Sadnan Hasan Dihan', title: 'CM', sex: 'M', batch: 'FIN-49', rating: 2105 },
  { name: 'Asif Iqbal', title: '', sex: 'M', batch: 'CSE-49', rating: 1912 },
  { name: 'Md Alamgir Hossain', title: '', sex: 'M', batch: 'MAT-48', rating: 1868 },
  { name: 'Mahmudul Hasan Shawon', title: '', sex: 'M', batch: 'IIT-11', rating: 1794 },
  { name: 'Nabila Rahman', title: '', sex: 'F', batch: 'ECO-50', rating: 1742 },
  { name: 'Tareq Aziz', title: '', sex: 'M', batch: 'PHY-49', rating: 1715 },
  { name: 'Md. Tanjim Hossen Ahad', title: '', sex: 'M', batch: 'CSE-51', rating: 1690 },
  { name: 'Sadia Afrin Mim', title: '', sex: 'F', batch: 'STAT-50', rating: 1664 },
  { name: 'Fahim Abrar', title: '', sex: 'M', batch: 'IBA-30', rating: 1648 },
  { name: 'Mehedi Hasan Shuvo', title: '', sex: 'M', batch: 'CSE-50', rating: 1625 },
  { name: 'Rashedul Islam', title: '', sex: 'M', batch: 'IIT-12', rating: 1605 },
  { name: 'Nusrat Jahan Tania', title: '', sex: 'F', batch: 'ENG-51', rating: 1588 },
  { name: 'Kamrul Hasan', title: '', sex: 'M', batch: 'CHEM-50', rating: 1570 },
  { name: 'Touhidul Islam', title: '', sex: 'M', batch: 'MAT-51', rating: 1554 },
  { name: 'Zobayer Ahmed', title: '', sex: 'M', batch: 'CSE-52', rating: 1538 },
  { name: 'Farhana Yasmin', title: '', sex: 'F', batch: 'IBA-31', rating: 1520 },
  { name: 'Ashikur Rahman', title: '', sex: 'M', batch: 'PHY-51', rating: 1506 },
  { name: 'Sajjad Hossain', title: '', sex: 'M', batch: 'ECO-51', rating: 1492 },
  { name: 'Mushfiqur Rahim', title: '', sex: 'M', batch: 'GEOL-50', rating: 1478 },
  { name: 'Khadiza Akter', title: '', sex: 'F', batch: 'CSE-51', rating: 1465 },
  { name: 'Tanvir Ahmed', title: '', sex: 'M', batch: 'IIT-13', rating: 1450 },
  { name: 'Raihan Chowdhury', title: '', sex: 'M', batch: 'STAT-52', rating: 1435 },
  { name: 'Shafin Mahmud', title: '', sex: 'M', batch: 'CSE-52', rating: 1420 },
  { name: 'Tasmia Tabassum', title: '', sex: 'F', batch: 'PHARM-51', rating: 1405 },
  { name: 'Muntasir Mamun', title: '', sex: 'M', batch: 'URP-50', rating: 1392 },
  { name: 'Nazmul Huda', title: '', sex: 'M', batch: 'MAT-52', rating: 1378 },
  { name: 'Al-Amin Sheikh', title: '', sex: 'M', batch: 'HIS-51', rating: 1364 },
  { name: 'Sabrina Sultana', title: '', sex: 'F', batch: 'BIO-51', rating: 1350 },
  { name: 'Habibur Rahman', title: '', sex: 'M', batch: 'CSE-53', rating: 1338 },
  { name: 'Naimur Rahman', title: '', sex: 'M', batch: 'ENV-52', rating: 1324 },
  { name: 'Rifat Hossain', title: '', sex: 'M', batch: 'IIT-14', rating: 1310 },
  { name: 'Fariha Hossain', title: '', sex: 'F', batch: 'ECO-52', rating: 1298 },
  { name: 'Shamim Ahmed', title: '', sex: 'M', batch: 'GOV-51', rating: 1285 },
  { name: 'Mahadi Hasan', title: '', sex: 'M', batch: 'PHY-52', rating: 1272 },
  { name: 'Tamim Iqbal', title: '', sex: 'M', batch: 'CSE-53', rating: 1258 },
  { name: 'Anika Tabassum', title: '', sex: 'F', batch: 'ENG-52', rating: 1244 },
  { name: 'Sajib Mia', title: '', sex: 'M', batch: 'SOC-52', rating: 1230 },
  { name: 'Sakibul Hasan', title: '', sex: 'M', batch: 'CHEM-52', rating: 1218 },
  { name: 'Nafis Sadik', title: '', sex: 'M', batch: 'IIT-14', rating: 1205 },
  { name: 'Mim Akter', title: '', sex: 'F', batch: 'STAT-53', rating: 1192 },
  { name: 'Rohan Uddin', title: '', sex: 'M', batch: 'CSE-53', rating: 1180 },
];

const JU_CSE_BLITZ_PLAYERS = [
  { name: 'Asif Iqbal', title: '', sex: 'M', batch: 'CSE-49', rating: 1912 },
  { name: 'Md. Tanjim Hossen Ahad', title: '', sex: 'M', batch: 'CSE-51', rating: 1735 },
  { name: 'Mehedi Hasan Shuvo', title: '', sex: 'M', batch: 'CSE-50', rating: 1680 },
  { name: 'Zobayer Ahmed', title: '', sex: 'M', batch: 'CSE-52', rating: 1610 },
  { name: 'Khadiza Akter', title: '', sex: 'F', batch: 'CSE-51', rating: 1560 },
  { name: 'Shafin Mahmud', title: '', sex: 'M', batch: 'CSE-52', rating: 1525 },
  { name: 'Habibur Rahman', title: '', sex: 'M', batch: 'CSE-53', rating: 1495 },
  { name: 'Tamim Iqbal', title: '', sex: 'M', batch: 'CSE-53', rating: 1460 },
  { name: 'Rohan Uddin', title: '', sex: 'M', batch: 'CSE-53', rating: 1430 },
  { name: 'Farhan Tanvir', title: '', sex: 'M', batch: 'CSE-50', rating: 1585 },
  { name: 'Nafisa Islam', title: '', sex: 'F', batch: 'CSE-51', rating: 1510 },
  { name: 'Ashfaqur Rahman', title: '', sex: 'M', batch: 'CSE-50', rating: 1640 },
  { name: 'Imtiaz Ahmed', title: '', sex: 'M', batch: 'CSE-51', rating: 1545 },
  { name: 'Tasnim Jahan', title: '', sex: 'F', batch: 'CSE-52', rating: 1445 },
  { name: 'Samiul Alim', title: '', sex: 'M', batch: 'CSE-52', rating: 1415 },
  { name: 'Shuvo Roy', title: '', sex: 'M', batch: 'CSE-50', rating: 1480 },
  { name: 'Mehnaz Karim', title: '', sex: 'F', batch: 'CSE-53', rating: 1385 },
  { name: 'Adib Hossain', title: '', sex: 'M', batch: 'CSE-52', rating: 1360 },
  { name: 'Tariqul Islam', title: '', sex: 'M', batch: 'CSE-51', rating: 1395 },
  { name: 'Nabil Hasan', title: '', sex: 'M', batch: 'CSE-53', rating: 1340 },
  { name: 'Pranto Barua', title: '', sex: 'M', batch: 'CSE-51', rating: 1470 },
  { name: 'Raisa Chowdhury', title: '', sex: 'F', batch: 'CSE-52', rating: 1320 },
  { name: 'Jawad Karim', title: '', sex: 'M', batch: 'CSE-53', rating: 1295 },
  { name: 'Sadia Islam', title: '', sex: 'F', batch: 'CSE-53', rating: 1265 },
];

async function createAndSimulate({
  slug,
  name,
  type,
  time_control,
  rounds_count,
  status,
  created_at,
  admin_id,
  roster,
  completedRounds,
  hasLiveRound,
  rng,
}) {
  await db.query(
    `INSERT INTO tournaments (slug, name, type, time_control, rounds_count, default_rating, status, admin_id, created_at)
     VALUES (?, ?, ?, ?, ?, 1200, ?, ?, ?)`,
    [slug, name, type, time_control, rounds_count, status, admin_id, created_at]
  );
  const t = await Tournament.findBySlug(slug);

  const insertedPlayers = [];
  for (const p of roster) {
    const created = await Player.create({
      tournament_id: t.id,
      name: p.name,
      title: p.title,
      sex: p.sex,
      batch: p.batch,
      rating: p.rating,
    });
    insertedPlayers.push(created);
  }

  const byId = {};
  insertedPlayers.forEach((p) => { byId[p.id] = p; });

  const totalToCreate = completedRounds + (hasLiveRound ? 1 : 0);
  for (let rNum = 1; rNum <= totalToCreate; rNum++) {
    const isLive = hasLiveRound && rNum === totalToCreate;
    const priorGames = await Pairing.getGamesForTournament(t.id);
    const plans = pairRound(insertedPlayers, priorGames);

    const createdRound = await Round.create({
      tournament_id: t.id,
      number: rNum,
      status: isLive ? 'draft' : 'completed',
    });

    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i];
      const createdPairing = await Pairing.create({
        round_id: createdRound.id,
        board: plan.board,
        white_id: plan.whiteId,
        black_id: plan.blackId,
        is_bye: plan.isBye ? 1 : 0,
        bye_for_id: plan.byeForId,
      });

      if (!plan.isBye) {
        // On a live round, leave top boards partly in progress and lower boards mixed so the hall feels alive
        const stillPlaying = isLive && (plan.board === 1 || plan.board === 3 || plan.board > 14 || (plan.board % 5 === 0));
        if (!stillPlaying) {
          const wR = byId[plan.whiteId]?.rating || 1500;
          const bR = byId[plan.blackId]?.rating || 1500;
          const res = simulateResult(wR, bR, rng);
          await Pairing.updateResult(createdPairing.id, res);
        }
      }
    }
  }

  const finalGames = await Pairing.getGamesForTournament(t.id, { completedOnly: true });
  const standings = computeStandings(insertedPlayers, finalGames);
  const leader = standings[0];
  console.log(
    `[Seed] "${name}" (${t.id}): ${insertedPlayers.length} players, ${totalToCreate}/${rounds_count} rounds (${status})` +
    (leader ? ` | Leader: ${leader.name} (${leader.score} pts)` : '')
  );
}

async function runSeed() {
  await initDb();
  const rng = makeRng(20261228);

  // Clear existing tournaments (cascades players, rounds, pairings, tournament_admins)
  await db.query('DELETE FROM tournaments');

  const superAdmin = await db.fetch('SELECT id FROM admins WHERE is_super = 1 ORDER BY id ASC LIMIT 1');
  const adminId = superAdmin?.id || null;

  const baseTs = Math.floor(Date.now() / 1000);

  // 1. Completed event: 6th JU Intra-University Rated Chess Tournament 2026 (41 players, 6/6 rounds)
  await createAndSimulate({
    slug: '6th-ju-intra-2026',
    name: '6th JU Intra-University Rated Chess 2026',
    type: 'intradept',
    time_control: '15+10',
    rounds_count: 6,
    status: 'completed',
    created_at: baseTs - 86400 * 120,
    admin_id: adminId,
    roster: JU_INTRA_PLAYERS,
    completedRounds: 6,
    hasLiveRound: false,
    rng,
  });

  // 2. Active Blitz event: JU CSE Department Blitz Cup 2026 (24 players, 3/5 rounds done)
  await createAndSimulate({
    slug: 'ju-cse-blitz-2026',
    name: 'JU CSE Department Blitz Cup 2026',
    type: 'intradept',
    time_control: '5+3',
    rounds_count: 5,
    status: 'active',
    created_at: baseTs - 86400 * 22,
    admin_id: adminId,
    roster: JU_CSE_BLITZ_PLAYERS,
    completedRounds: 3,
    hasLiveRound: false,
    rng,
  });

  // 3. Featured live event: ULAB FIDE Open Rapid Rating Chess 2026 (48 players, Rounds 1-5 done, Round 6 live)
  await createAndSimulate({
    slug: 'ulab-fide-open-2026',
    name: 'ULAB FIDE Open Rapid Rating Chess 2026',
    type: 'open',
    time_control: '10+5',
    rounds_count: 7,
    status: 'active',
    created_at: baseTs - 86400 * 17,
    admin_id: adminId,
    roster: ULAB_PLAYERS,
    completedRounds: 5,
    hasLiveRound: true,
    rng,
  });

  const totals = await db.fetch(
    'SELECT (SELECT COUNT(*) FROM tournaments) AS t, (SELECT COUNT(*) FROM players) AS p, (SELECT COUNT(*) FROM rounds) AS r, (SELECT COUNT(*) FROM pairings) AS g'
  );
  console.log(`[Seed] Done! Totals -> Tournaments: ${totals.t}, Players: ${totals.p}, Rounds: ${totals.r}, Pairings: ${totals.g}`);
}

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Seed] Fatal error:', err);
    process.exit(1);
  });
