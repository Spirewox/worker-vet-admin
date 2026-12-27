import assert from "node:assert/strict";
import { test } from "node:test";
import { cvKind, isSafeCvLink } from "../src/app/lib/cvFile.ts";

const at = (path: string) => `https://res.cloudinary.com/demo/${path}`;

test("a PDF saved under a name with no extension still opens", () => {
  assert.equal(cvKind(at("image/upload/v1/cv/abc.pdf"), "Ada Obi's cv"), "pdf");
  assert.equal(cvKind(at("image/upload/v1/cv/abc.PDF"), undefined), "pdf");
});

test("a Word file is known by its name, or by having no extension anywhere", () => {
  assert.equal(cvKind(at("raw/upload/v1/cv/abc"), "Ada Obi's cv"), "word");
  assert.equal(cvKind(at("raw/upload/v1/cv/abc"), "ada.docx"), "word");
});

test("the name decides when the address has no extension; the address wins when it has one", () => {
  assert.equal(cvKind(at("raw/upload/v1/cv/abc"), "ada.pdf"), "pdf");
  assert.equal(cvKind(at("image/upload/v1/cv/abc.png"), "ada.pdf"), "other");
});

test("only web and email links in a CV can be followed", () => {
  assert.equal(isSafeCvLink("https://linkedin.com/in/ada"), true);
  assert.equal(isSafeCvLink("mailto:ada@example.com"), true);
  for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x", "file:///c:/x", "#top", null]) {
    assert.equal(isSafeCvLink(bad), false);
  }
});
