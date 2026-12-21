// Draws the "now hiring" picture for a job from the brand's own post templates.
// It runs in the browser on a canvas: nothing is sent anywhere and it costs
// nothing. Words come from the job; colours come from the design tokens.
import logoPrimary from "../../wv/logo/png/primary.png";
import logoReversed from "../../wv/logo/png/reversed.png";
import manager from "../assets/cast/woman-manager.webp";
import carer from "../assets/cast/woman-care.webp";
import founder from "../assets/cast/man-founder.webp";
import graduate from "../assets/cast/man-graduate.webp";
import { flatIconUrl, jobIcon, lineIconSvg } from "../components/brand/icons";
import type { IJob } from "../interface/job.interface";
import { jobLink } from "./jobLink";
import { requirementPoints } from "./requirements";
import { plainLink } from "./shortLink";

export type AdLayout = "figure" | "requirements";
export type AdSize = "portrait" | "square" | "story";
export type AdFigure = "woman-manager" | "woman-care" | "man-founder" | "man-graduate";

export const AD_LAYOUTS: { value: AdLayout; label: string }[] = [
  { value: "requirements", label: "Requirements" },
  { value: "figure", label: "Figure" },
];
export const AD_SIZES: { value: AdSize; label: string }[] = [
  { value: "portrait", label: "Feed, 1080 × 1350" },
  { value: "square", label: "Square, 1080 × 1080" },
  { value: "story", label: "Story, 1080 × 1920" },
];
export const AD_FIGURES: { value: AdFigure; label: string; src: string }[] = [
  { value: "woman-manager", label: "Manager", src: manager },
  { value: "woman-care", label: "Carer", src: carer },
  { value: "man-founder", label: "Founder", src: founder },
  { value: "man-graduate", label: "Graduate", src: graduate },
];

export interface AdWords {
  title: string;
  employer: string;
  location: string;
  salary: string;
  points: string[];
  icon: string;
  /** Where to apply. Empty until the job is posted. */
  link: string;
}
export interface AdDesign { layout: AdLayout; size: AdSize; figure: AdFigure }

/** What a job says, ready to edit before it is drawn. */
export const adFromJob = (job: Partial<IJob>): { words: AdWords; design: AdDesign } => {
  const points = requirementPoints(job.requirements).slice(0, 5);
  const icon = jobIcon(job);
  return {
    words: {
      title: job.job_title?.trim() ?? "", employer: job.employer_name?.trim() ?? "", location: job.location?.trim() ?? "",
      salary: (job.salary_range ?? "").replace(/\s*-\s*/, " to "), points, icon, link: jobLink(job._id),
    },
    design: { layout: points.length >= 2 ? "requirements" : "figure", size: "portrait", figure: icon === "care" ? "woman-care" : "woman-manager" },
  };
};

export const hiringLine = (employer: string) => `${employer.trim() || "Our client"} is hiring`;

/** The words to post beside the picture. */
export const adCaption = (w: AdWords) => [
  `${hiringLine(w.employer)}: ${w.title}${w.location ? `, ${w.location}` : ""}.`,
  w.salary && `Salary: ${w.salary}.`,
  w.points.length ? `What you need:\n${w.points.map((p) => `- ${p}`).join("\n")}` : "",
  `Take the Workervet test, then apply with your certificate.${w.link ? `\nApply here: ${w.link}` : ""}`,
].filter(Boolean).join("\n\n");

const SIZES: Record<AdSize, { w: number; h: number; top: number; bottom: number }> = {
  portrait: { w: 1080, h: 1350, top: 72, bottom: 72 },
  square: { w: 1080, h: 1080, top: 64, bottom: 64 },
  // The app covers the top and the foot of a story, so nothing sits there.
  story: { w: 1080, h: 1920, top: 250, bottom: 340 },
};
const M = 72;

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (src: string) => {
  const kept = pictures.get(src);
  if (kept) return kept;
  const made = new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => { pictures.delete(src); fail(new Error("A picture for the ad did not load.")); };
    img.src = src;
  });
  pictures.set(src, made);
  return made;
};
const lineIcon = (name: string, colour: string, size: number) =>
  picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(lineIconSvg(name, colour, size))}`);

type Ctx = CanvasRenderingContext2D;

/** Sets a line as large as fits, so that a web address or a name is not cut. */
const fit = (ctx: Ctx, text: string, room: number, px: number, font: (weight: number, px: number) => void, weight = 600, least = 20) => {
  for (let size = px; size >= least; size -= 1) { font(weight, size); if (ctx.measureText(text).width <= room) return; }
};

/** A plate from the kit's gradient token: its stops, at its angle. */
const plate = (ctx: Ctx, name: string, w: number, h: number) => {
  const value = token(name);
  const angle = ((Number(value.match(/(\d+)deg/)?.[1] ?? 180) - 90) * Math.PI) / 180;
  const reach = (Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle))) / 2;
  const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
  const g = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
  for (const [, colour, at] of value.matchAll(/(#[0-9a-f]{6})\s+(\d+)%/gi)) g.addColorStop(Number(at) / 100, colour);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // A little paper grain, so the plate does not band.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 160;
  const t = tile.getContext("2d")!;
  const data = t.createImageData(160, 160);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() * 255;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 10;
  }
  t.putImageData(data, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, w, h);
};

const box = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
};

const wrap = (ctx: Ctx, text: string, width: number) => {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
};
/** Cuts a line to its width. Tells the caller when words were lost. */
const clip = (ctx: Ctx, text: string, width: number) => {
  if (ctx.measureText(text).width <= width) return { text, cut: false };
  let s = text;
  while (s && ctx.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return { text: `${s.trimEnd()}…`, cut: true };
};

/** Draws the ad and says which words did not fit. */
export const drawJobAd = async (target: HTMLCanvasElement, words: AdWords, design: AdDesign, current: () => boolean = () => true) => {
  const size = SIZES[design.size];
  const { w, h, top } = size;
  const display = token("--wv-font-display") || "sans-serif";
  const sans = token("--wv-font-text") || "sans-serif";
  const c = { blue: token("--wv-blue"), ink: token("--wv-ink"), bond: token("--wv-bond"), registry: token("--wv-registry"), white: token("--wv-white"), pressed: token("--wv-blue-pressed"), rule: token("--wv-slate-soft") };
  const requirements = design.layout === "requirements";
  const face = requirements ? c.bond : c.ink;

  await Promise.all([document.fonts.load(`800 100px ${display}`), document.fonts.load(`600 24px ${sans}`), document.fonts.load(`400 38px ${sans}`)]);
  const [logo, figure, place, pay, certified, next, tick, jobPicture] = await Promise.all([
    picture(requirements ? logoReversed : logoPrimary),
    picture(AD_FIGURES.find((f) => f.value === design.figure)!.src),
    lineIcon("location", requirements ? c.bond : c.blue, 104), lineIcon("subscription", requirements ? c.bond : c.blue, 104),
    lineIcon("certified", c.blue, 104), lineIcon("next", c.bond, 72), lineIcon("passed", c.blue, 80),
    picture(flatIconUrl(words.icon)),
  ]);

  // Drawn aside and copied in one go, so the preview never shows a half.
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "top";
  const cut = new Set<string>();
  const font = (weight: number, px: number, family = sans) => { ctx.font = `${weight} ${px}px ${family}`; };
  const roomy = design.size === "story";
  const tight = design.size === "square";

  plate(ctx, requirements ? "--wv-gradient-stamp-pad" : "--wv-gradient-bond-paper", w, h);
  ctx.drawImage(logo, M, top, 300, (300 * logo.height) / logo.width);
  let y = top + 54 + (tight ? 44 : roomy ? 84 : 72);

  // The chip.
  font(600, 24);
  ctx.letterSpacing = "3.4px";
  const chip = "NOW HIRING";
  box(ctx, M, y, ctx.measureText(chip).width + 41, 56, 8, requirements ? c.bond : c.blue);
  ctx.fillStyle = requirements ? c.registry : c.bond;
  ctx.fillText(chip, M + 22, y + 17);
  ctx.letterSpacing = "0px";
  y += 56 + (tight ? 28 : 40);

  // Who is hiring.
  fit(ctx, hiringLine(words.employer), w - 2 * M, 40, font, 400, 28);
  const who = clip(ctx, hiringLine(words.employer), w - 2 * M);
  if (who.cut) cut.add("employer");
  ctx.fillStyle = face;
  ctx.fillText(who.text, M, y);
  y += 40 + (tight ? 16 : 24);

  const recordTop = roomy ? h - size.bottom : h - size.bottom - 38;
  const pad = tight ? 32 : 44;
  const inner = w - 2 * M - 2 * pad;
  const link = plainLink(words.link);
  const footH = (tight ? 88 : 112) + (link ? (tight ? 26 : 30) : 0);
  const headH = 22 + (tight ? 20 : 30);
  const over = tight ? 28 : 48;
  const listAt = (body: number) => {
    font(400, body);
    const rows = words.points.map((p) => wrap(ctx, p, inner - 62));
    return { rows, height: rows.reduce((a, r) => a + r.length * body * 1.25 + body * 0.55, 0) };
  };
  // What the title may take: the list below it comes first.
  const spare = requirements ? recordTop - over - (2 * pad + headH + listAt(tight ? 26 : 30).height + footH) - y - (tight ? 96 : 128) : Infinity;

  // The role: as large as fits, on two lines, or three in a story.
  // A long one takes a line more rather than lose a word.
  let maxLines = roomy ? 3 : 2;
  let px = 0;
  let lines: string[] = [];
  const role = words.title.trim() || "Job title";
  const set = (from: number, least: number) => {
    for (px = from; px >= least; px -= 4) {
      font(800, px, display);
      ctx.letterSpacing = `${-0.02 * px}px`;
      lines = wrap(ctx, role, w - 2 * M);
      if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= w - 2 * M) && lines.length * px * 0.98 <= spare) return true;
    }
    px = least;
    return false;
  };
  if (!set(tight ? 108 : 160, 64)) { maxLines += 1; set(80, 48); }
  if (lines.length > maxLines || lines.some((l) => ctx.measureText(l).width > w - 2 * M)) cut.add("job title");
  for (const [i, line] of lines.slice(0, maxLines).entries()) {
    const more = i === maxLines - 1 && lines.length > maxLines ? "…" : "";
    ctx.fillText(clip(ctx, line + more, w - 2 * M).text, M - px * 0.03, y);
    y += px * 0.98;
  }
  ctx.letterSpacing = "0px";
  y += tight ? 24 : 40;

  // The foot: a rule and the particulars. A story has none, the app covers it.
  if (!roomy) {
    font(600, 22);
    ctx.letterSpacing = "3.1px";
    const line = [words.title, words.location, requirements && "Certificate required"].filter(Boolean).join(" · ").toUpperCase();
    const record = clip(ctx, line, w - 2 * M - (requirements ? 0 : 300)).text;
    ctx.fillStyle = requirements ? c.bond : c.registry;
    ctx.fillRect(M, recordTop, Math.max(440, ctx.measureText(record).width), 2);
    ctx.fillText(record, M, recordTop + 18);
    ctx.letterSpacing = "0px";
  }

  if (requirements) {
    // Where and how much, on one line.
    font(400, 38);
    let x = M;
    for (const [icon, text, field] of [[place, words.location, "location"], [pay, words.salary, "salary"]] as const) {
      if (!text) continue;
      const room = w - M - x - 60;
      if (room < 160) { cut.add(field); continue; }
      const fits = clip(ctx, text, room);
      if (fits.cut) cut.add(field);
      ctx.drawImage(icon, x, y - 3, 44, 44);
      ctx.fillStyle = c.bond;
      ctx.fillText(fits.text, x + 58, y);
      x += 58 + ctx.measureText(fits.text).width + 48;
    }
    if (words.location || words.salary) y += 44 + (tight ? 28 : 44);

    // The card: what the job asks for, then the certificate.
    const space = recordTop - over - y;
    let body = roomy ? 38 : tight ? 28 : 34;
    let { rows, height: listH } = listAt(body);
    while (pad * 2 + headH + listH + footH > space && body > 24) { body -= 2; ({ rows, height: listH } = listAt(body)); }
    while (rows.length && pad * 2 + headH + listH + footH > space) {
      const gone = rows.pop()!;
      listH -= gone.length * body * 1.25 + body * 0.55;
      cut.add("requirements");
    }
    const cardH = pad * 2 + (rows.length ? headH + listH : 0) + footH;
    // The card stands on the record line.
    let cy = Math.max(y, recordTop - over - cardH);
    if (roomy) cy = y;
    ctx.save();
    ctx.shadowColor = `color-mix(in srgb, ${c.registry} 30%, transparent)`;
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    box(ctx, M, cy, w - 2 * M, cardH, 20, c.white);
    ctx.restore();
    cy += pad;
    if (rows.length) {
      font(600, 22);
      ctx.letterSpacing = "3.1px";
      ctx.fillStyle = c.pressed;
      ctx.fillText("WHAT YOU NEED", M + pad, cy);
      ctx.letterSpacing = "0px";
      cy += headH;
      font(400, body);
      for (const row of rows) {
        ctx.drawImage(tick, M + pad, cy + body * 0.02, body * 1.1, body * 1.1);
        ctx.fillStyle = c.ink;
        for (const line of row) { ctx.fillText(line, M + pad + 62, cy); cy += body * 1.25; }
        cy += body * 0.55;
      }
      ctx.fillStyle = c.rule;
      ctx.fillRect(M + pad, cy + 2, inner, 2);
    }
    const mark = tight ? 56 : 72;
    const line = cy + (footH - mark) / 2 + (rows.length ? 14 : 0);
    ctx.drawImage(jobPicture, M + pad, line, mark, mark);
    const [big, small] = tight ? [36, 28] : [44, 32];
    const block = big + (link ? 12 + small : 0);
    font(800, big, display);
    ctx.fillStyle = c.ink;
    ctx.fillText("Apply with your certificate", M + pad + mark + 24, line + (mark - block) / 2);
    if (link) {
      fit(ctx, link, inner - mark - 24, small, font);
      ctx.fillStyle = c.pressed;
      ctx.fillText(link, M + pad + mark + 24, line + (mark - block) / 2 + big + 12);
    }
  } else {
    // The figure stands on the foot of the page, right of the words.
    const tall = roomy ? 900 : tight ? 500 : 640;
    const wide = (tall * figure.width) / figure.height;
    ctx.drawImage(figure, w - 56 - wide, h - tall + 6, wide, tall);
    const room = w - 56 - wide - 40 - M - 78;
    font(400, 38);
    // The way to apply stands in front of the figure, the width of the page.
    const button = link ? 148 : 104;
    const bar = recordTop - (roomy ? 0 : tight ? 24 : 40) - button;
    const foot = bar - (tight ? 16 : 32);
    const rows = [[place, words.location, "location"], [pay, words.salary, "salary"], [certified, "Workervet certificate required", ""]] as const;
    for (const [icon, text, field] of rows) {
      if (!text) continue;
      if (y + 52 > foot) { if (field) cut.add(field); continue; }
      const fits = clip(ctx, text, room);
      if (fits.cut && field) cut.add(field);
      ctx.drawImage(icon, M, y, 52, 52);
      ctx.fillStyle = c.ink;
      ctx.fillText(fits.text, M + 78, y + 7);
      y += tight ? 66 : 82;
    }
    box(ctx, M, bar, w - 2 * M, button, 12, c.ink);
    font(link ? 800 : 600, link ? 40 : 34, link ? display : sans);
    ctx.fillStyle = c.bond;
    ctx.fillText("Apply with your certificate", M + 44, bar + (link ? 32 : 35));
    if (link) {
      fit(ctx, link, w - 2 * M - 88 - 56, 32, font);
      ctx.fillStyle = c.rule;
      ctx.fillText(link, M + 44, bar + 86);
    }
    ctx.drawImage(next, w - M - 44 - 36, bar + button / 2 - 18, 36, 36);
  }

  if (current()) {
    target.width = w;
    target.height = h;
    target.getContext("2d")!.drawImage(canvas, 0, 0);
  }
  return { cut: [...cut] };
};

export const adBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) =>
  canvas.toBlob((b) => (b ? done(b) : fail(new Error("The picture was not made. Try again."))), "image/png"));

export const adFileName = (w: AdWords, size: AdSize) =>
  `${[w.title, w.location, size].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "job-ad"}.png`;
