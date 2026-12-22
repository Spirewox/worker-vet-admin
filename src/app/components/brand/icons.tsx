// Workervet icons for the whole app.
//
// The drawings are the kit's own files (src/wv/icons). Where the kit has no
// icon for the job, one is drawn below on the same 24 px grid with the same
// 2 px round stroke, as the brand asks. Nothing comes from another library.
//
// Two rules from the brand are applied here so no screen has to remember them:
// icons under 20 px use the filled style, larger ones use the line style.
import * as React from "react";

const lineFiles = import.meta.glob("../../../wv/icons/line/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const filledFiles = import.meta.glob("../../../wv/icons/filled/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const flatFiles = import.meta.glob("../../../wv/icons/flat/*.svg", { query: "?url", import: "default", eager: true }) as Record<string, string>;

const jobFiles = import.meta.glob("../../assets/job-icons/*.svg", { query: "?url", import: "default", eager: true }) as Record<string, string>;

const byName = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.split("/").pop()!.replace(".svg", ""), value]));

const inner = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

const line = Object.fromEntries(Object.entries(byName(lineFiles)).map(([k, v]) => [k, inner(v)]));
const filled = Object.fromEntries(Object.entries(byName(filledFiles)).map(([k, v]) => [k, inner(v)]));
const flat = { ...byName(flatFiles), ...byName(jobFiles) };

// Drawn for the app: same grid, same stroke, round ends, solid dots.
const dot = (x: number, y: number, r = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const drawn: Record<string, string> = {
  dashboard: '<rect x="4" y="4" width="7" height="9" rx="1.5"/><rect x="4" y="16.500" width="7" height="3.500" rx="1"/><rect x="14.500" y="4" width="5.500" height="3.500" rx="1"/><rect x="14.500" y="11" width="5.500" height="9" rx="1.500"/>',
  settings: `<path d="M4 7h6M16 7h4M4 17h3M13 17h7"/><circle cx="13" cy="7" r="2.500"/><circle cx="10" cy="17" r="2.500"/>`,
  back: '<path d="M20 12H4"/><path d="M10.500 5.500L4 12l6.500 6.500"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  more: dot(5.5, 12, 1.75) + dot(12, 12, 1.75) + dot(18.5, 12, 1.75),
  alert: `<path d="M12 4L2.800 20h18.400z"/><path d="M12 10v4"/>${dot(12, 17, 1.1)}`,
  copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2"/><path d="M15.500 5.500v-.500a1.500 1.500 0 0 0-1.500-1.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h.500"/>',
  download: '<path d="M12 4v11"/><path d="M7 10.500l5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 15.500v-11"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  hidden: '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><path d="M4.500 4.500l15 15"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3.100-3.100a4 4 0 0 0-5.700-5.700L12 6.300"/><path d="M14 10a4 4 0 0 0-5.700 0l-3.100 3.100a4 4 0 0 0 5.700 5.700L12 17.700"/>',
  edit: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/><path d="M13.500 7l3.500 3.500"/>',
  delete: '<path d="M4 7h16"/><path d="M9 7V4.500h6V7"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  play: '<circle cx="12" cy="12" r="8.500"/><path d="M10 8.800v6.400l5.200-3.200z" fill="currentColor" stroke-linejoin="round"/>',
  print: '<path d="M7 8V4h10v4"/><rect x="3.500" y="8" width="17" height="8.500" rx="2"/><path d="M7 13.500h10V20H7z"/>',
  share: `<path d="M8.200 10.800l7.600-4.100M8.200 13.200l7.600 4.100"/>${dot(6, 12, 2.6)}${dot(18, 5.5, 2.6)}${dot(18, 18.5, 2.6)}`,
  star: '<path d="M12 3.800l2.500 5.200 5.700.800-4.100 4 1 5.700L12 16.800l-5.100 2.700 1-5.700-4.100-4 5.700-.800z"/>',
  delivery: `<path d="M3 6h11v10.500H3z"/><path d="M14 10h4l3 3.500v3h-7"/>${dot(7.5, 17.5, 2.2)}${dot(17, 17.5, 2.2)}`,
  stop: '<circle cx="12" cy="12" r="8.500"/><path d="M6.200 6.200l11.600 11.600"/>',
  signout: '<path d="M13 4H6.500A1.500 1.500 0 0 0 5 5.500v13A1.500 1.500 0 0 0 6.500 20H13"/><path d="M10 12h10.500"/><path d="M16.500 8l4 4-4 4"/>',
  signin: '<path d="M11 4h6.500A1.500 1.500 0 0 1 19 5.500v13a1.500 1.500 0 0 1-1.500 1.500H11"/><path d="M3.500 12H14"/><path d="M10 8l4 4-4 4"/>',
  send: '<path d="M20.500 3.500L3.500 10l7 3.500 3.500 7z"/><path d="M10.500 13.500l4-4"/>',
  waiting: '<path d="M12 3.500a8.500 8.500 0 1 1-8.500 8.500"/>',
  table: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M3.500 9.500h17M3.500 14.500h17M9.500 9.500v10"/>',
  cards: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
  phone: '<path d="M6.500 3.500h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A16 16 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>',
  // For the course editor.
  bold: '<path d="M7 4.500h6a3.750 3.750 0 0 1 0 7.500H7zM7 12h7a3.750 3.750 0 0 1 0 7.500H7z"/>',
  italic: '<path d="M10 4.500h7M7 19.500h7M14 4.500l-4 15"/>',
  heading: '<path d="M6 4.500v15M18 4.500v15M6 12h12"/>',
  subheading: '<path d="M4 6v12M13 6v12M4 12h9"/><path d="M17 12.500h3.500L18.500 15a2 2 0 1 1-1.700 3"/>',
  bullets: `<path d="M9.500 6.500h11M9.500 12h11M9.500 17.500h11"/>${dot(4.8, 6.5)}${dot(4.8, 12)}${dot(4.8, 17.5)}`,
  numbers: '<path d="M10.500 6.500h10M10.500 12h10M10.500 17.500h10"/><path d="M4 5.500l1.500-1v5M3.800 14.800c1-1.200 2.700-.800 2.700.400 0 1-1.500 1.800-2.700 3.300h2.900"/>',
  quote: '<path d="M4 5v14"/><path d="M8.500 8h11M8.500 12h11M8.500 16h7"/>',
  callout: `<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M12 8.500v4.500"/>${dot(12, 16, 1.1)}`,
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><circle cx="8.700" cy="9.500" r="1.700"/><path d="M4 17l4.700-4.200 3.300 2.700 3.700-4.200 4.500 4.500"/>',
  video: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
  divider: '<path d="M3.500 12h17"/><path d="M7 6.500h10M7 17.500h10" opacity=".45"/>',
  undo: '<path d="M8.500 5L4 9.500 8.500 14"/><path d="M4 9.500h10a5.500 5.500 0 0 1 0 11h-3"/>',
  redo: '<path d="M15.500 5L20 9.500 15.500 14"/><path d="M20 9.500H10a5.500 5.500 0 0 0 0 11h3"/>',
  assist: '<path d="M11 4l1.700 4.800L17.500 10.500l-4.800 1.700L11 17l-1.700-4.800L4.500 10.500l4.800-1.700z"/><path d="M18.500 15.500v5M16 18h5"/>',
  chart: '<path d="M4 4v14.500A1.500 1.500 0 0 0 5.500 20H20"/><path d="M8 14.500l3.500-4 3 2.500 5-6"/>',
};

// Drawings that turn solid in the filled style.
const drawnFilled: Record<string, string> = {
  dashboard: drawn.dashboard.replace(/<rect /g, '<rect fill="currentColor" '),
  cards: drawn.cards.replace(/<rect /g, '<rect fill="currentColor" '),
  settings: drawn.settings.replace(/<circle /g, '<circle fill="currentColor" '),
  star: drawn.star.replace("<path ", '<path fill="currentColor" '),
};

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, "name" | "ref"> {
  /** Force a style. Left out, icons under 20 px are filled and the rest are line. */
  filled?: boolean;
}

const isSmall = (className = "") => /(?:^|\s)(?:w|size)-(?:2|2\.5|3|3\.5|4)(?:\s|$)/.test(className);

export const Icon = ({ name, filled: force, className = "w-5 h-5", ...props }: IconProps & { name: string }) => {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const solid = force ?? isSmall(className);
  const body = (solid ? filled[name] ?? drawnFilled[name] : undefined) ?? line[name] ?? drawn[name] ?? "";
  // The kit's filled files use a mask with a fixed id; give each copy its own.
  const markup = body.replace(/id="([^"]+)"/g, `id="$1-${id}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${id})`);
  // The same object while the drawing is the same. A new one makes React draw
  // the icon again, and a press that began on the old drawing is then lost.
  const html = React.useMemo(() => ({ __html: markup }), [markup]);
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={props["aria-label"] ? undefined : true}
      {...props}
      className={`shrink-0 ${className}`}
      dangerouslySetInnerHTML={html}
    />
  );
};

/** The illustrated icon: Vet Blue bodies, Ink strokes, one Manila part. 40 px and up. */
export const FlatIcon = ({ name, className = "w-12 h-12" }: { name: string; className?: string }) => (
  <img src={flat[name] ?? flat.document} alt="" className={`shrink-0 ${className}`} />
);

const traitIcons: Record<string, string> = { teamwork: "team", professionalism: "jobs" };
/** The kit has an icon for each trait; a trait it does not know takes the results icon. */
export const traitIcon = (trait = "") => {
  const key = trait.trim().toLowerCase();
  const known = [...Object.keys(traitIcons), "trust", "integrity", "accountability", "communication", "ethics", "confidentiality"];
  // A course is named after its trait: "Workplace ethics" takes the ethics icon.
  const found = known.find((k) => key.includes(k));
  return found ? traitIcons[found] ?? found : flat[key] ? key : "results";
};

export const departmentIcon = (department = "") => {
  const d = department.toLowerCase();
  if (d.includes("care")) return "trust";
  if (d.includes("operation")) return "tracking";
  if (d.includes("admin")) return "document";
  if (d.includes("sales") || d.includes("customer")) return "communication";
  return "department";
};

/** The icons a job can wear, in the order they are offered. */
export const JOB_ICONS: { name: string; label: string; words?: RegExp }[] = [
  { name: "care", label: "Care", words: /\b(care|carer|nurse|nursing|health|clinic|patient|support worker)/i },
  { name: "delivery", label: "Delivery", words: /\b(deliver|dispatch|courier|logistic|warehouse|rider)/i },
  { name: "driving", label: "Driving", words: /\b(driver|driving|chauffeur)/i },
  { name: "kitchen", label: "Kitchen", words: /\b(cook|chef|kitchen|cater|baker|waiter|waitress|restaurant)/i },
  { name: "cleaning", label: "Cleaning", words: /\b(clean|housekeep|laundry|janitor)/i },
  { name: "shop", label: "Shop", words: /\b(shop|store|retail|cashier|sales|merchandis)/i },
  { name: "tools", label: "Trades", words: /\b(technician|mechanic|electric|plumb|carpent|maintenance|builder|construction)/i },
  { name: "computer", label: "Computing", words: /\b(software|developer|data|engineer|designer|it support|computer)/i },
  { name: "phone", label: "Customer calls", words: /\b(customer|call cent|helpdesk|receptionist|front desk)/i },
  { name: "teaching", label: "Teaching", words: /\b(teach|tutor|trainer|instructor|lecturer)/i },
  { name: "farming", label: "Farming", words: /\b(farm|agric|garden|poultry)/i },
  { name: "document", label: "Office", words: /\b(record|admin|clerk|secretary|office|account)/i },
  { name: "tracking", label: "Operations", words: /\b(operation|coordinat|supervis|manager)/i },
  { name: "team", label: "Team" },
  { name: "jobs", label: "Any job" },
];

/** The icon chosen for a job, or the one its title suggests, or its department's. */
export const jobIcon = (job: { icon?: string; job_title?: string; department?: unknown }) => {
  if (job.icon && flat[job.icon]) return job.icon;
  const guess = JOB_ICONS.find((i) => i.words?.test(job.job_title ?? ""));
  if (guess) return guess.name;
  const d = job.department as { department_name?: string } | string | undefined;
  return departmentIcon(typeof d === "string" ? d : d?.department_name);
};

/** Where an illustrated icon's file is, for drawing it on a canvas. */
export const flatIconUrl = (name: string) => flat[name] ?? flat.document;

/** A line icon as a standalone SVG in one colour, for drawing it on a canvas. */
export const lineIconSvg = (name: string, colour: string, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" color="${colour}">${line[name] ?? drawn[name] ?? ""}</svg>`;

// Names the screens use, each tied to one brand drawing.
const make = (name: string) => {
  const Named = (props: IconProps) => <Icon name={name} {...props} />;
  Named.displayName = `Icon(${name})`;
  return Named;
};

export const AlertCircle = make("alert");
export const AlertTriangle = make("alert");
export const ArrowLeft = make("back");
export const ArrowRight = make("next");
export const Award = make("certificate");
export const Assist = make("assist");
export const Ban = make("stop");
export const BarChart3 = make("results");
export const BookOpen = make("course");
export const Briefcase = make("jobs");
export const Cards = make("cards");
export const Chart = make("chart");
export const Check = make("passed");
export const CheckCircle = make("accountability");
export const CheckCircle2 = make("accountability");
export const ChevronDown = make("down");
export const ChevronLeft = make("left");
export const ChevronRight = make("right");
export const Circle = make("stop");
export const ClipboardCheck = make("test");
export const Clock = make("timer");
export const Copy = make("copy");
export const CreditCard = make("subscription");
export const DollarSign = make("subscription");
export const Download = make("download");
export const Edit2 = make("edit");
export const Eye = make("recorded");
export const EyeOff = make("hidden");
export const FileSpreadsheet = make("document");
export const FileText = make("document");
export const GraduationCap = make("course");
export const History = make("tracking");
export const ImageIcon = make("image");
export const Inbox = make("invitation");
export const LayoutDashboard = make("dashboard");
export const LayoutGrid = make("dashboard");
export const LinkIcon = make("link");
export const ListChecks = make("tracking");
export const Loader2 = make("waiting");
export const Lock = make("confidentiality");
export const LogIn = make("signin");
export const LogOut = make("signout");
export const Mail = make("invitation");
export const MapPin = make("location");
export const Medal = make("certified");
export const Menu = make("menu");
export const Pencil = make("edit");
export const PlayCircle = make("play");
export const Plus = make("add");
export const Printer = make("print");
export const RotateCcw = make("retake");
export const Search = make("search");
export const Send = make("send");
export const Settings = make("settings");
export const Share2 = make("share");
export const Shield = make("certified");
export const ShieldCheck = make("certified");
export const SlidersHorizontal = make("settings");
export const Sparkles = make("certified");
export const Star = make("star");
export const TableIcon = make("table");
export const Trash2 = make("delete");
export const TrendingDown = make("results");
export const TrendingUp = make("results");
export const Trophy = make("results");
export const Truck = make("delivery");
export const Upload = make("upload");
export const UserCog = make("profile");
export const UserIcon = make("profile");
export const UserPlus = make("profile");
export const Users = make("team");
export const Video = make("play");
export const Wallet = make("subscription");
export const X = make("failed");
export const XCircle = make("failed");
