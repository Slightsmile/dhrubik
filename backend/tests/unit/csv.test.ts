import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { detectDelimiter, loadDataset, parseDataset, parseDelimited } from "../../src/lib/csv";

const DATASET = resolve(process.cwd(), "../MARKORA_BCS_50_MCQ_Dataset.csv");

const HEADER = "id,subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation";

describe("parseDelimited", () => {
  it("parses quoted fields containing the delimiter", () => {
    const rows = parseDelimited('a,"b, c",d\r\ne,f,g', ",");
    expect(rows).toEqual([["a", "b, c", "d"], ["e", "f", "g"]]);
  });

  it("unescapes doubled quotes", () => {
    expect(parseDelimited('"say ""hi""",x', ",")).toEqual([['say "hi"', "x"]]);
  });

  it("handles LF and CRLF and drops blank lines", () => {
    expect(parseDelimited("a,b\n\nc,d\r\n", ",")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("supports tab separators", () => {
    expect(parseDelimited("a\tb\tc\n1\t2\t3", "\t")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });
});

describe("detectDelimiter", () => {
  it("prefers tabs for TSV and commas for CSV", () => {
    expect(detectDelimiter(HEADER.replace(/,/g, "\t"))).toBe("\t");
    expect(detectDelimiter(HEADER)).toBe(",");
  });
});

describe("parseDataset", () => {
  it("strips the UTF-8 BOM so the first header is 'id'", () => {
    const rows = parseDataset(`\uFEFF${HEADER}\n1,S,T,Q,a,b,c,d,A,Why`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "1", subject: "S", correct_answer: "A", explanation: "Why" });
  });

  it("preserves Bangla text and fields with embedded commas", () => {
    const rows = parseDataset(`${HEADER}\n1,"Geography, Environment & Disaster",Geography,প্রশ্ন?,ক,খ,গ,ঘ,B,কারণ`);
    expect(rows[0].subject).toBe("Geography, Environment & Disaster");
    expect(rows[0].question).toBe("প্রশ্ন?");
    expect(rows[0].explanation).toBe("কারণ");
  });

  it("reads a TSV as well as a CSV", () => {
    const rows = parseDataset(`${HEADER.replace(/,/g, "\t")}\n1\tS\tT\tQ\ta\tb\tc\td\tC\tWhy`);
    expect(rows).toHaveLength(1);
    expect(rows[0].correct_answer).toBe("C");
  });

  it("rejects a missing required column", () => {
    expect(() => parseDataset("id,subject\n1,S")).toThrow(/missing required column "topic"/);
  });

  it("rejects an invalid answer key", () => {
    expect(() => parseDataset(`${HEADER}\n1,S,T,Q,a,b,c,d,E,Why`)).toThrow(/invalid correct_answer "E"/);
  });
});

describe("the real MARKORA dataset", () => {
  it("loads all 50 official MCQs with UTF-8 Bangla intact", () => {
    const rows = loadDataset(DATASET);
    expect(rows).toHaveLength(50);
    expect(rows.map((r) => r.id)).toEqual(Array.from({ length: 50 }, (_, i) => String(i + 1)));
    expect(rows.some((r) => /[\u0980-\u09FF]/.test(r.question))).toBe(true);
    expect(rows.find((r) => r.id === "21")?.subject).toBe("Geography, Environment & Disaster");
    expect(rows.every((r) => ["A", "B", "C", "D"].includes(r.correct_answer))).toBe(true);
  });
});

describe("the dataset on disk keeps its BOM and CRLF", () => {
  it("starts with a UTF-8 BOM", () => {
    expect(readFileSync(DATASET).subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(true);
  });
});
