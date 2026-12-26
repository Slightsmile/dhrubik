/**
 * Dataset loader for MARKORA_BCS_50_MCQ_Dataset.csv.
 * Handles comma- or tab-delimited files, an optional UTF-8 BOM, RFC 4180
 * quoted fields (e.g. "Geography, Environment & Disaster") and CRLF endings.
 */
import { readFileSync } from "node:fs";

export interface DatasetRow {
  id: string;
  subject: string;
  topic: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
}

const REQUIRED_COLUMNS: (keyof DatasetRow)[] = [
  "id",
  "subject",
  "topic",
  "question",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "correct_answer",
  "explanation",
];

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF/LF. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function detectDelimiter(headerLine: string): "," | "\t" {
  const tabs = (headerLine.match(/\t/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return tabs > commas ? "\t" : ",";
}

/** Parse raw dataset text (CSV or TSV) into validated rows. */
export function parseDataset(raw: string): DatasetRow[] {
  // Strip the BOM so the first header is "id", not "\uFEFFid".
  const text = raw.replace(/^\uFEFF/, "");
  const headerEnd = text.search(/\r?\n/);
  const delimiter = detectDelimiter(headerEnd === -1 ? text : text.slice(0, headerEnd));
  const [header, ...body] = parseDelimited(text, delimiter);
  if (!header) throw new Error("Dataset is empty");

  const columns = header.map((h) => h.trim().toLowerCase());
  for (const col of REQUIRED_COLUMNS) {
    if (!columns.includes(col)) {
      throw new Error(`Dataset is missing required column "${col}" (found: ${columns.join(", ")})`);
    }
  }

  return body.map((cells, index) => {
    const record = Object.fromEntries(
      columns.map((col, i) => [col, (cells[i] ?? "").trim()]),
    ) as unknown as DatasetRow;
    const line = index + 2;
    if (!record.question || !record.correct_answer) {
      throw new Error(`Dataset row ${line} is missing a question or correct_answer`);
    }
    if (!["A", "B", "C", "D"].includes(record.correct_answer)) {
      throw new Error(`Dataset row ${line} has invalid correct_answer "${record.correct_answer}"`);
    }
    return record;
  });
}

export function loadDataset(filePath: string): DatasetRow[] {
  return parseDataset(readFileSync(filePath, "utf8"));
}
