import assert from "node:assert/strict";
import { test } from "node:test";
import { isPdfCv } from "../src/app/lib/cvFile.ts";

const at = (path: string) => `https://res.cloudinary.com/demo/${path}`;

test("a PDF saved under a name with no extension still opens", () => {
  assert.equal(isPdfCv(at("image/upload/v1/cv/abc.pdf"), "Ada Obi's cv"), true);
  assert.equal(isPdfCv(at("image/upload/v1/cv/abc.PDF"), undefined), true);
});

test("a Word file is not taken for a PDF", () => {
  assert.equal(isPdfCv(at("raw/upload/v1/cv/abc"), "Ada Obi's cv"), false);
  assert.equal(isPdfCv(at("raw/upload/v1/cv/abc"), "ada.docx"), false);
});

test("the name decides when the address has no extension; the address wins when it has one", () => {
  assert.equal(isPdfCv(at("raw/upload/v1/cv/abc"), "ada.pdf"), true);
  assert.equal(isPdfCv(at("image/upload/v1/cv/abc.png"), "ada.pdf"), false);
});
