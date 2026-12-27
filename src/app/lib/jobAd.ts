// Draws the "now hiring" picture for a job from the brand's own post templates.
// It runs in the browser on a canvas: nothing is sent anywhere and it costs
// nothing. Words come from the job; colours come from the design tokens.
import logoPrimary from "../../wv/logo/png/primary.png";
import logoReversed from "../../wv/logo/png/reversed.png";
import manager from "../assets/cast/woman-manager.webp";
import carer from "../assets/cast/woman-care.webp";
import founder from "../assets/cast/man-founder.webp";
import graduate from "../assets/cast/man-graduate.webp";
import interview from "../assets/photos/interview.webp";
import chair from "../assets/photos/chair.webp";
import laptop from "../assets/photos/laptop.webp";
import candidate from "../assets/photos/candidate.webp";
import { flatIconUrl, jobIcon, lineIconSvg } from "../components/brand/icons";
import type { IJob } from "../interface/job.interface";
import { shortDescription } from "./adText";
import { jobLink } from "./jobLink";
import { requirementPoints } from "./requirements";
import { salaryText } from "./salary";
import { plainLink } from "./shortLink";

export type AdLayout = "figure" | "requirements" | "description";
export type AdSize = "portrait" | "square" | "story";
export type AdFigure = "woman-manager" | "woman-care" | "man-founder" | "man-graduate";
export type AdPhoto = "interview" | "chair" | "laptop" | "candidate";

export const AD_LAYOUTS: { value: AdLayout; label: string }[] = [
  { value: "requirements", label: "Requirements" },
  { value: "description", label: "Short description" },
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
/** The brand's photographs. `at` is the part to keep in view when one is cropped, across and down. */
export const AD_PHOTOS: { value: AdPhoto; label: string; src: string; at: [number, number] }[] = [
  { value: "interview", label: "Interview", src: interview, at: [0.5, 0.36] },
  { value: "chair", label: "Empty chair", src: chair, at: [0.9, 0.9] },
  { value: "laptop", label: "At a laptop", src: laptop, at: [0.5, 0.3] },
  { value: "candidate", label: "Candidate", src: candidate, at: [0.5, 0.2] },
];

export interface AdWords {
  title: string;
  employer: string;
  location: string;
  salary: string;
  /** What the work is, in two or three sentences. */
  description: string;
  points: string[];
  icon: string;
  /** Where to apply. Empty until the job is posted. */
  link: string;
}
export interface AdDesign { layout: AdLayout; size: AdSize; figure: AdFigure; photo: AdPhoto }

/** What a job says, ready to edit before it is drawn. */
export const adFromJob = (job: Partial<IJob>): { words: AdWords; design: AdDesign } => {
  const points = requirementPoints(job.requirements).slice(0, 5);
  const icon = jobIcon(job);
  return {
    words: {
      title: job.job_title?.trim() ?? "", employer: job.employer_name?.trim() ?? "", location: job.location?.trim() ?? "",
      salary: salaryText(job.salary_range).replace(/\s*-\s*/, " to "), description: shortDescription(job.job_description), points, icon, link: jobLink(job._id),
    },
    design: { layout: points.length >= 2 ? "requirements" : "figure", size: "portrait", figure: icon === "care" ? "woman-care" : "woman-manager", photo: icon === "computer" ? "laptop" : "interview" },
  };
};

export const hiringLine = (employer: string) => `${employer.trim() || "Our client"} is hiring`;

/** The way in, and what it takes. The same words stand on every ad. */
const APPLY = "Apply for the job";
const TEST = "Character test is mandatory";

/** The words to post beside the picture. */
export const adCaption = (w: AdWords, layout: AdLayout) => [
  `${hiringLine(w.employer)}: ${w.title}${w.location ? `, ${w.location}` : ""}.`,
  layout === "description" && w.description,
  w.salary && `Salary: ${w.salary}.`,
  w.points.length ? `What you need:\n${w.points.map((p) => `- ${p}`).join("\n")}` : "",
  `${APPLY}${w.link ? `: ${w.link}` : "."}\n${TEST}.`,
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

  const photo = AD_PHOTOS.find((p) => p.value === design.photo)!;

  await Promise.all([document.fonts.load(`800 100px ${display}`), document.fonts.load(`600 24px ${sans}`), document.fonts.load(`400 38px ${sans}`)]);
  const [logo, figure, place, pay, next, tick, jobPicture, scene] = await Promise.all([
    picture(requirements ? logoReversed : logoPrimary),
    picture(AD_FIGURES.find((f) => f.value === design.figure)!.src),
    lineIcon("location", requirements ? c.bond : c.blue, 104), lineIcon("subscription", requirements ? c.bond : c.blue, 104),
    lineIcon("next", c.bond, 72), lineIcon("passed", c.blue, 80),
    picture(flatIconUrl(words.icon)), design.layout === "description" ? picture(photo.src) : null,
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
  const recordTop = roomy ? h - size.bottom : h - size.bottom - 38;
  const link = plainLink(words.link);
  let y = 0;

  // The foot: a rule and the particulars. A story has none, the app covers it.
  const record = (room: number) => {
    if (roomy) return;
    font(600, 22);
    ctx.letterSpacing = "3.1px";
    const line = [words.title, words.location].filter(Boolean).join(" · ").toUpperCase();
    const { text } = clip(ctx, line, room);
    ctx.fillStyle = requirements ? c.bond : c.registry;
    ctx.fillRect(M, recordTop, Math.max(440, ctx.measureText(text).width), 2);
    ctx.fillText(text, M, recordTop + 18);
    ctx.letterSpacing = "0px";
  };
  // Where and how much, on one line.
  const particulars = () => {
    font(400, 38);
    let x = M;
    for (const [icon, text, field] of [[place, words.location, "location"], [pay, words.salary, "salary"]] as const) {
      if (!text) continue;
      const room = w - M - x - 60;
      if (room < 160) { cut.add(field); continue; }
      const fits = clip(ctx, text, room);
      if (fits.cut) cut.add(field);
      ctx.drawImage(icon, x, y - 3, 44, 44);
      ctx.fillStyle = face;
      ctx.fillText(fits.text, x + 58, y);
      x += 58 + ctx.measureText(fits.text).width + 48;
    }
  };
  // The way to apply, the width of the page.
  const button = link ? 188 : 144;
  const applyBar = (bar: number) => {
    box(ctx, M, bar, w - 2 * M, button, 12, c.ink);
    font(800, 44, display);
    ctx.fillStyle = c.bond;
    ctx.fillText(APPLY, M + 44, bar + 30);
    font(600, 30);
    ctx.fillText(TEST, M + 44, bar + 84);
    if (link) {
      fit(ctx, link, w - 2 * M - 88 - 56, 30, font, 400);
      ctx.fillStyle = c.rule;
      ctx.fillText(link, M + 44, bar + 128);
    }
    ctx.drawImage(next, w - M - 44 - 36, bar + button / 2 - 18, 36, 36);
  };
  const nowHiring = (fill: string, ink: string, atEnd = false) => {
    font(600, 24);
    ctx.letterSpacing = "3.4px";
    const chip = "NOW HIRING";
    const wide = ctx.measureText(chip).width + 41;
    const x = atEnd ? w - M - wide : M;
    box(ctx, x, y, wide, 56, 8, fill);
    ctx.fillStyle = ink;
    ctx.fillText(chip, x + 22, y + 17);
    ctx.letterSpacing = "0px";
  };
  const finish = () => {
    if (current()) {
      target.width = w;
      target.height = h;
      target.getContext("2d")!.drawImage(canvas, 0, 0);
    }
    return { cut: [...cut] };
  };

  if (scene) {
    // A photograph, and the words on paper under it. The words are measured
    // first and the photograph takes what they leave.
    const gap = tight ? { top: 36, logo: 24, who: 10, role: 18, text: 22, row: 22, bar: 28 } : { top: 52, logo: 36, who: 14, role: 26, text: 34, row: 34, bar: 40 };
    const room = w - 2 * M;
    const leastPhoto = roomy ? 560 : tight ? 236 : 380;
    const row = words.location || words.salary ? 44 + gap.row : 0;
    const role = words.title.trim() || "Job title";
    const whoPx = tight ? 32 : 36;
    const measure = (px: number, body: number) => {
      font(800, px, display);
      ctx.letterSpacing = `${-0.02 * px}px`;
      const title = wrap(ctx, role, room);
      const wide = title.some((l) => ctx.measureText(l).width > room);
      ctx.letterSpacing = "0px";
      font(400, body);
      const text = wrap(ctx, words.description, room);
      const height = gap.top + 54 + gap.logo + whoPx + gap.who + title.length * px * 0.98 + gap.role
        + (text.length ? text.length * body * 1.32 + gap.text : 0) + row + button + gap.bar;
      return { px, body, title, text, wide, height };
    };
    const [mostRole, leastRole, mostBody, leastBody] = roomy ? [140, 64, 44, 34] : tight ? [104, 48, 32, 26] : [132, 56, 40, 30];
    const maxTitle = roomy ? 3 : 2;
    let set = measure(mostRole, mostBody);
    const fits = () => !set.wide && set.title.length <= maxTitle && set.height <= recordTop - leastPhoto;
    // The role gives way first, then the description, because that is what this ad is for.
    while (!fits() && (set.px > leastRole || set.body > leastBody)) {
      set = set.px > leastRole ? measure(set.px - 4, set.body) : measure(set.px, set.body - 1);
    }
    const title = set.title.slice(0, maxTitle);
    if (set.wide || set.title.length > maxTitle) cut.add("job title");
    set.height -= (set.title.length - title.length) * set.px * 0.98;
    const text = [...set.text];
    while (text.length > 1 && set.height > recordTop - leastPhoto) { text.pop(); set.height -= set.body * 1.32; }
    if (text.length < set.text.length) { cut.add("description"); text[text.length - 1] += "…"; }

    const edge = Math.round(recordTop - set.height);
    const scale = Math.max(w / scene.width, edge / scene.height);
    const [sw, sh] = [w / scale, edge / scale];
    ctx.drawImage(scene, (scene.width - sw) * photo.at[0], (scene.height - sh) * photo.at[1], sw, sh, 0, 0, w, edge);
    ctx.save();
    ctx.translate(0, edge);
    plate(ctx, "--wv-gradient-bond-paper", w, h - edge);
    ctx.restore();
    // The label shares the logo's row, so nothing covers the photograph.
    y = edge + gap.top;
    nowHiring(c.blue, c.bond, true);
    ctx.drawImage(logo, M, y, 260, (260 * logo.height) / logo.width);
    y += 54 + gap.logo;
    fit(ctx, hiringLine(words.employer), room, whoPx, font, 400, 26);
    const who = clip(ctx, hiringLine(words.employer), room);
    if (who.cut) cut.add("employer");
    ctx.fillStyle = c.ink;
    ctx.fillText(who.text, M, y);
    y += whoPx + gap.who;
    font(800, set.px, display);
    ctx.letterSpacing = `${-0.02 * set.px}px`;
    for (const [i, line] of title.entries()) {
      const more = i === maxTitle - 1 && set.title.length > maxTitle ? "…" : "";
      ctx.fillText(clip(ctx, line + more, room).text, M - set.px * 0.03, y);
      y += set.px * 0.98;
    }
    ctx.letterSpacing = "0px";
    y += gap.role;
    font(400, set.body);
    for (const line of text) { ctx.fillText(clip(ctx, line, room).text, M, y); y += set.body * 1.32; }
    if (text.length) y += gap.text;
    particulars();
    applyBar(y + row);
    record(room);
    return finish();
  }

  plate(ctx, requirements ? "--wv-gradient-stamp-pad" : "--wv-gradient-bond-paper", w, h);
  ctx.drawImage(logo, M, top, 300, (300 * logo.height) / logo.width);
  y = top + 54 + (tight ? 44 : roomy ? 84 : 72);

  // The chip.
  nowHiring(requirements ? c.bond : c.blue, requirements ? c.registry : c.bond);
  y += 56 + (tight ? 28 : 40);

  // Who is hiring.
  fit(ctx, hiringLine(words.employer), w - 2 * M, 40, font, 400, 28);
  const who = clip(ctx, hiringLine(words.employer), w - 2 * M);
  if (who.cut) cut.add("employer");
  ctx.fillStyle = face;
  ctx.fillText(who.text, M, y);
  y += 40 + (tight ? 16 : 24);

  const pad = tight ? 32 : 44;
  const inner = w - 2 * M - 2 * pad;
  const footH = (tight ? 98 : 142) + (link ? (tight ? 32 : 40) : 0);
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

  record(w - 2 * M - (requirements ? 0 : 300));

  if (requirements) {
    particulars();
    if (words.location || words.salary) y += 44 + (tight ? 28 : 44);

    // The card: what the job asks for, then the way to apply.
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
    const block = big + 12 + small + (link ? 10 + small : 0);
    const x = M + pad + mark + 24;
    let at = line + (mark - block) / 2;
    font(800, big, display);
    ctx.fillStyle = c.ink;
    ctx.fillText(APPLY, x, at);
    at += big + 12;
    font(600, small);
    ctx.fillText(TEST, x, at);
    if (link) {
      fit(ctx, link, inner - mark - 24, small, font);
      ctx.fillStyle = c.pressed;
      ctx.fillText(link, x, at + small + 10);
    }
  } else {
    // The figure stands on the foot of the page, right of the words.
    const tall = roomy ? 900 : tight ? 500 : 640;
    const wide = (tall * figure.width) / figure.height;
    ctx.drawImage(figure, w - 56 - wide, h - tall + 6, wide, tall);
    const room = w - 56 - wide - 40 - M - 78;
    font(400, 38);
    // The way to apply stands in front of the figure.
    const bar = recordTop - (roomy ? 0 : tight ? 24 : 40) - button;
    const foot = bar - (tight ? 16 : 32);
    const rows = [[place, words.location, "location"], [pay, words.salary, "salary"]] as const;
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
    applyBar(bar);
  }

  return finish();
};

export const adBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) =>
  canvas.toBlob((b) => (b ? done(b) : fail(new Error("The picture was not made. Try again."))), "image/png"));

export const adFileName = (w: AdWords, size: AdSize) =>
  `${[w.title, w.location, size].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "job-ad"}.png`;
