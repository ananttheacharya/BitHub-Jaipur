import { describe, it, expect } from "vitest";
import { checkLegend, parseFacultyDirectory, parseFacultyLegend } from "../src/import/faculty";

describe("faculty legend", () => {
  const csv = "faculty_code,full_name,source_file\nabt,Dr. A  B Tester,tt.pdf\nJKC,,tt.pdf\nXYZ,Prof. X,tt.pdf\n";
  it("upper-cases codes, tidies spaces, keeps blanks as 'no name'", () => {
    const r = parseFacultyLegend(csv);
    expect(r.problems).toEqual([]);
    expect(r.entries).toEqual([
      { facultyCode: "ABT", fullName: "Dr. A B Tester", sourceFile: "tt.pdf" },
      { facultyCode: "JKC", fullName: null, sourceFile: "tt.pdf" },
      { facultyCode: "XYZ", fullName: "Prof. X", sourceFile: "tt.pdf" },
    ]);
  });
  it("a repeated code with a different name is reported, the same name is fine", () => {
    const r = parseFacultyLegend("faculty_code,full_name,source_file\nABT,Dr. A,x\nABT,Dr. A,y\nABT,Dr. Other,z\n");
    expect(r.entries).toHaveLength(1);
    expect(r.problems).toEqual(['line 4: ABT has two different names ("Dr. A" and "Dr. Other")']);
  });
  it("a name filled in later beats an earlier blank", () => {
    expect(parseFacultyLegend("faculty_code,full_name,source_file\nABT,,x\nABT,Dr. A,y\n").entries[0].fullName).toBe("Dr. A");
  });
  it("needs the right header", () => {
    expect(parseFacultyLegend("code,name\nA,B").problems).toEqual(["header must have faculty_code and full_name"]);
  });
  it("compares with the codes the timetable uses", () => {
    const { entries } = parseFacultyLegend(csv);
    expect(checkLegend(entries, ["ABT", "JKC", "NEW", "abt"])).toEqual({ withoutName: ["JKC", "NEW"], notInTimetable: ["XYZ"] });
  });
});

describe("official faculty directory", () => {
  const H = "faculty_code,full_name,email,department\n";
  it("accepts good rows and normalises codes and emails", () => {
    const r = parseFacultyDirectory(H + "abt,Dr. A,A@College.EDU,Maths\nJKC,Dr. J,j@college.edu,\n");
    expect(r.problems).toEqual([]);
    expect(r.rows).toEqual([
      { facultyCode: "ABT", fullName: "Dr. A", email: "a@college.edu", department: "Maths" },
      { facultyCode: "JKC", fullName: "Dr. J", email: "j@college.edu", department: null },
    ]);
  });
  it("reports bad emails and duplicates by line", () => {
    const r = parseFacultyDirectory(H + "ABT,Dr. A,not-an-email,\nABT,Dr. B,b@c.edu,\nXYZ,Dr. X,b@c.edu,\nQQ,Dr. Q,q@c.edu,\nQQ,Dr. Q2,q2@c.edu,\n");
    expect(r.rows.map((x) => x.facultyCode)).toEqual(["ABT", "QQ"]); // line 2 failed, so line 3 may use ABT
    expect(r.problems).toHaveLength(3);
    expect(r.problems[0]).toMatch(/^line 2: email/);
    expect(r.problems[1]).toBe("line 4: email b@c.edu appears twice");
    expect(r.problems[2]).toBe("line 6: code QQ appears twice");
  });
});
