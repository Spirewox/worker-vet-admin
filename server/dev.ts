// Lets the sample-data app reach the real AI on a developer's own machine.
// Off unless VITE_AI_LOCAL=true, and never part of a build.
import type { Connect, Plugin } from "vite";
import { AiError, MAX_CV_BYTES, analyseCandidate, draftCourse } from "./ai.ts";

const body = (req: Connect.IncomingMessage) => new Promise<string>((done, fail) => {
  const parts: Buffer[] = [];
  let size = 0;
  req.on("data", (part: Buffer) => {
    size += part.length;
    if (size > MAX_CV_BYTES * 1.5) { fail(new AiError("That is too large to send.", 413)); req.destroy(); } else parts.push(part);
  });
  req.on("end", () => done(Buffer.concat(parts).toString("utf8")));
  req.on("error", fail);
});

export const localAi = (): Plugin => ({
  name: "workervet-local-ai",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__ai", (req, res) => {
      const answer = (status: number, data: unknown) => {
        res.statusCode = status;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(data));
      };
      void (async () => {
        // Each call costs money, so only this app's own pages may make one.
        if (req.method !== "POST" || !req.headers.origin || new URL(req.headers.origin).host !== req.headers.host) return answer(403, { message: "Not allowed" });
        try {
          const input = JSON.parse(await body(req));
          if (req.url === "/course-draft") return answer(200, await draftCourse(input));
          if (req.url === "/candidate-analysis")
            return answer(200, await analyseCandidate({ record: input.record, cv: input.cv ? Buffer.from(input.cv, "base64") : null }));
          answer(404, { message: "Not found" });
        } catch (e) {
          answer(e instanceof AiError ? e.status : 500, { message: e instanceof AiError ? e.message : "The AI did not answer. Try again." });
        }
      })();
    });
  },
});
