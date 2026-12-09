import { readFile } from "node:fs/promises";

const [mode, file] = process.argv.slice(2);
if (!["reviews", "trial"].includes(mode) || !file) {
  throw new Error("Usage: node evals/score.js <reviews|trial> <file.json>");
}

const rows = JSON.parse((await readFile(file, "utf8")).trim());
const ratio = (numerator, denominator) => denominator ? `${numerator}/${denominator}` : "not applicable";

if (mode === "reviews") {
  const scores = {};
  for (const [run, cases] of Object.entries(rows)) {
    const answered = cases.filter(({ decision }) => decision !== "no answer");
    let claims = 0;
    let supportedClaims = 0;
    let pairs = 0;
    let supportedPairs = 0;
    for (const review of answered) {
      for (const claim of review.claims) {
        claims++;
        pairs += claim.pairs.length;
        supportedPairs += claim.pairs.filter(Boolean).length;
        if (claim.supported ?? claim.pairs.includes(true)) supportedClaims++;
      }
    }
    scores[run] = {
      answered: `${answered.length}/${cases.length}`,
      citationSupport: ratio(supportedPairs, pairs),
      evidenceCoverage: ratio(supportedClaims, claims),
      correctDecisions: ratio(answered.filter(({ decision }) => decision === "correct").length, cases.length),
      omissions: answered.reduce((total, { omitted }) => total + omitted.length, 0),
    };
  }
  console.log(JSON.stringify(scores, null, 2));
} else {
  const results = {};
  for (const workflow of ["research-ai", "usual-search"]) {
    const attempts = rows.filter((row) => row.workflow === workflow);
    const times = attempts.filter(({ correct, sourced }) => correct && sourced).map(({ seconds }) => {
      if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`Invalid completion time for ${workflow}`);
      return seconds;
    }).sort((a, b) => a - b);
    const middle = Math.floor(times.length / 2);
    const medianSeconds = times.length === 0 ? null : (times[Math.floor((times.length - 1) / 2)] + times[middle]) / 2;
    results[workflow] = { correctAndSourced: `${times.length}/${attempts.length}`, medianSeconds };
  }
  console.log(JSON.stringify(results, null, 2));
}
