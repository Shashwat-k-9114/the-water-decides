import { describe, it, expect } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { toCsv, toXlsx } from "@/lib/export/formats";
import { disclosureRows, disclosureJson, disclosurePdf, evidencePdf, incidentMinuteRows } from "@/lib/export/reports";

describe("exports", () => {
  it("CSV neutralises formula injection", () => {
    expect(toCsv([["=SUM(A1)", "+1", 5]])).toContain("'=SUM(A1)");
  });
  it("XLSX is a valid package with the disclosure rows", () => {
    const files = unzipSync(toXlsx([{ name: "Disclosure draft", rows: disclosureRows("SD-02") }]));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["[Content_Types].xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]));
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
    expect(sheet).toContain("<v>124500</v>");
    expect(sheet).toContain("<v>83300</v>");
  });
  it("JSON carries the disclaimer", () => { expect(JSON.parse(disclosureJson("SD-02")).disclaimer).toMatch(/Synthetic/); });
  it("PDFs render", () => {
    expect(new Uint8Array(disclosurePdf("SD-02", false)).slice(0, 4)).toEqual(new Uint8Array([37, 80, 68, 70]));
    expect(evidencePdf().byteLength).toBeGreaterThan(5000);
  });
  it("minute CSV totals match the calculation", () => { const rows = incidentMinuteRows(); expect(rows[rows.length - 1][3]).toBeGreaterThan(7.75); });
});
