// Short job links: /j/ and seven characters. The code is worked out from the
// job's own id, so nothing is stored and no outside shortener is involved.
// Letters that are easy to misread (i, l, o, u) are left out, and capitals do
// not matter, because people type these from a picture.
const LETTERS = "0123456789abcdefghjkmnpqrstvwxyz";

/** The seven characters for a job id. The same id always gives the same code. */
export const jobCode = (id: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  let code = "";
  for (let i = 0; i < 7; i++) { code = LETTERS[h & 31] + code; h >>>= 5; }
  return code;
};

/** What someone typed, as a code: capitals and look-alikes put right. */
export const readCode = (typed: string) =>
  typed.toLowerCase().replace(/[^0-9a-z]/g, "").replace(/o/g, "0").replace(/[il]/g, "1");

export const shortJobLink = (site: string, id: string) => `${site.replace(/\/+$/, "")}/j/${jobCode(id)}`;

/** A link as it is read, without the https://. */
export const plainLink = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
