// loadtest/summarize.js
// Turns JMeter result files (.jtl, CSV) into Markdown tables: one row per request, with count,
// errors, average, median, 90th/95th/99th percentile, max and throughput.
//
//   node loadtest/summarize.js "10 users" results/10.jtl "50 users" results/50.jtl ...
//
// Pairs of arguments: a heading, then a .jtl file.

const fs = require('fs');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') quoted = false; else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

function stats(rows) {
  const times = rows.map((r) => r.elapsed).sort((a, b) => a - b);
  const start = Math.min(...rows.map((r) => r.ts));
  const end = Math.max(...rows.map((r) => r.ts + r.elapsed));
  const seconds = Math.max(0.001, (end - start) / 1000);
  return {
    count: rows.length,
    errors: rows.filter((r) => !r.ok).length,
    avg: times.reduce((a, b) => a + b, 0) / times.length,
    p50: pct(times, 50),
    p90: pct(times, 90),
    p95: pct(times, 95),
    p99: pct(times, 99),
    max: times[times.length - 1],
    rps: rows.length / seconds,
    seconds,
    codes: rows.reduce((m, r) => ({ ...m, [r.code]: (m[r.code] || 0) + 1 }), {}),
  };
}

function summarize(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  const head = parseCsvLine(lines[0]);
  const col = (n) => head.indexOf(n);
  const rows = lines.slice(1).map((l) => {
    const c = parseCsvLine(l);
    return {
      ts: Number(c[col('timeStamp')]),
      elapsed: Number(c[col('elapsed')]),
      label: c[col('label')],
      code: c[col('responseCode')],
      ok: c[col('success')] === 'true',
      threads: Number(c[col('allThreads')]),
    };
  });
  const labels = [...new Set(rows.map((r) => r.label))];
  return {
    total: stats(rows),
    peakThreads: Math.max(...rows.map((r) => r.threads)),
    perLabel: labels.map((label) => ({ label, ...stats(rows.filter((r) => r.label === label)) })),
  };
}

const f1 = (n) => n.toFixed(1);
const args = process.argv.slice(2);
const md = [];
for (let i = 0; i < args.length; i += 2) {
  const title = args[i];
  const s = summarize(args[i + 1]);
  const t = s.total;
  md.push(`### ${title}`, '');
  md.push(`${t.count} requests in ${f1(t.seconds)} s, **${f1(t.rps)} requests/s**, ${t.errors} errors (${f1((100 * t.errors) / t.count)}%), up to ${s.peakThreads} threads at once. Status codes: ${Object.entries(t.codes).map(([k, v]) => `${k} × ${v}`).join(', ')}.`, '');
  md.push('| Request | Count | Errors | Avg ms | Median | 90% | 95% | 99% | Max | Req/s |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of [...s.perLabel, { label: '**All requests**', ...t }]) {
    md.push(`| ${r.label} | ${r.count} | ${r.errors} | ${f1(r.avg)} | ${r.p50} | ${r.p90} | ${r.p95} | ${r.p99} | ${r.max} | ${f1(r.rps)} |`);
  }
  md.push('');
}
console.log(md.join('\n'));
