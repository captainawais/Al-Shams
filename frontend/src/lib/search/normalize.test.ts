import { describe, expect, it } from "vitest";
import { expandSearchTerm } from "./normalize";

describe("expandSearchTerm", () => {
  it("expands a Roman-Urdu term to its English and Urdu synonyms", () => {
    expect(expandSearchTerm("chawal")).toEqual(expect.arrayContaining(["chawal", "chaval", "rice", "چاول"]));
  });

  it("expands an Urdu-script term to its Roman-Urdu and English synonyms", () => {
    expect(expandSearchTerm("چینی")).toEqual(expect.arrayContaining(["چینی", "cheeni", "chini", "sugar"]));
  });

  it("is case-insensitive", () => {
    expect(expandSearchTerm("RICE")).toEqual(expect.arrayContaining(["rice", "chawal", "chaval", "چاول"]));
  });

  it("returns just the term when it has no lexicon match", () => {
    expect(expandSearchTerm("olpers")).toEqual(["olpers"]);
  });

  it("returns an empty list for blank input", () => {
    expect(expandSearchTerm("   ")).toEqual([]);
  });
});
