import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { setTimeout as delay } from "node:timers/promises";
import { questions } from "./questions.js";

const evaluate = async ({ id, question, results, backend }) => {
  process.env.NODE_ENV ??= "test";
  const load = (file) => import(pathToFileURL(resolve(backend, "src", file)).href);
  const { FALLBACK_CHAIN, tavily } = await load("ai/model.js");
  const { searchAgent } = await load("ai/agent/search.agent.js");
  const { generateResponse } = await load("services/ai.service.js");
  tavily.search = async () => ({ results });
  tavily.extract = async () => ({ results: [], failedResults: [] });
  let model;

  for (const modelId of FALLBACK_CHAIN) {
    const agent = searchAgent(modelId);
    const stream = agent.stream.bind(agent);
    agent.stream = (...args) => {
      model = modelId;
      return stream(...args);
    };
  }

  try {
    const { finalMessage, citations } = await generateResponse([{ role: "user", content: question }], undefined, AbortSignal.timeout(45000));
    return { id, model, answer: finalMessage, citations };
  } catch (error) {
    return { id, model, error: error.name };
  }
};

const runQuestion = (backend, question) => new Promise((finish) => {
  const worker = new Worker(new URL(import.meta.url), { workerData: { ...question, backend } });
  const timeout = setTimeout(() => {
    finish({ id: question.id, error: "Worker timeout" });
    void worker.terminate();
  }, 55000);
  worker.once("message", finish);
  worker.once("error", (error) => finish({ id: question.id, error: error.name }));
  worker.once("exit", () => {
    clearTimeout(timeout);
    finish({ id: question.id, error: "Worker exited without an answer" });
  });
});

if (isMainThread) {
  const args = process.argv.slice(2);
  const resume = args.includes("--resume");
  const [output, sourceDirectory = "."] = args.filter((arg) => arg !== "--resume");
  if (!output) throw new Error("Usage: node evals/run.js <output.json> [backend directory] [--resume]");

  const backend = resolve(sourceDirectory);
  const git = (...args) => execFileSync("git", args, { cwd: backend, encoding: "utf8" }).trimEnd();
  const revision = git("rev-parse", "HEAD");
  const implementationDiff = git("status", "--porcelain", "--", "src");
  const report = { revision, implementationDiff, date: new Date().toISOString(), questionCount: questions.length, answers: [] };
  if (resume) {
    const previous = JSON.parse(await readFile(output, "utf8"));
    if (previous.revision !== revision || previous.implementationDiff !== implementationDiff) {
      throw new Error("The evaluation revision changed. Start a new report.");
    }
    report.date = previous.date;
    report.answers = previous.answers.filter(({ error }) => !error);
  }
  const recorded = new Set(report.answers.map(({ id }) => id));
  const pending = questions.filter(({ id }) => !recorded.has(id));
  for (const [index, question] of pending.entries()) {
    report.answers.push(await runQuestion(backend, question));
    report.answers.sort((first, second) => first.id - second.id);
    await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Recorded ${report.answers.length}/${questions.length} evaluations`);
    if (index < pending.length - 1) await delay(6000);
  }
  if (report.answers.some(({ error }) => error)) process.exitCode = 1;
} else {
  parentPort.postMessage(await evaluate(workerData));
}
