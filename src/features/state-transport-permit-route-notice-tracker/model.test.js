import { describe, expect, it } from "vitest";
import {
  NOTICE_SCENARIO_PLAYBOOK, NOTICE_STATUSES, buildObjectionChecklist,
  deriveNoticeStatus, filterNotices, findOverlappingRoutes,
  isOfficialHttpsUrl, normalizeNoticeStatus, validateNoticeRecord
} from "./model.js";

const valid = {
  title: "Route consultation notice",
  noticeIdentifier: "NOTICE-LOCAL-001",
  issuingAuthority: "Published transport authority",
  officialUrl: "https://transport.example.gov/notice",
  publishedOn: "2026-10-01",
  reviewedOn: "2026-10-02",
  geography: "District corridor",
  routeDescription: "Route A between public terminal and market stop",
  objectionDeadline: "2026-10-20",
  noticeStatus: "open-for-objection",
  responseChannel: "Channel stated in notice"
};

describe("transport notice validation", () => {
  it("requires source provenance and route context", () => {
    const result = validateNoticeRecord({});
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("officialUrl");
    expect(result.errors).toContain("routeDescription");
  });
  it("accepts a complete HTTPS source record", () => {
    expect(validateNoticeRecord(valid).valid).toBe(true);
  });
  it("rejects insecure or credential-bearing URLs", () => {
    expect(isOfficialHttpsUrl("http://example.gov")).toBe(false);
    expect(isOfficialHttpsUrl("https://user:pass@example.gov")).toBe(false);
  });
  it("normalises unknown statuses to unclear", () => {
    expect(normalizeNoticeStatus("withdrawn")).toBe("withdrawn");
    expect(normalizeNoticeStatus("approved-ish")).toBe("unclear");
    expect(NOTICE_STATUSES).toContain("unclear");
  });
  it("recognises a withdrawn notice only from an explicit withdrawal list", () => {
    expect(deriveNoticeStatus(valid, ["NOTICE-LOCAL-001"])).toBe("withdrawn");
    expect(deriveNoticeStatus(valid, [])).toBe("open-for-objection");
  });
  it("does not invent a response deadline", () => {
    const result = validateNoticeRecord({ ...valid, objectionDeadline: "" });
    expect(result.warnings.some(value => value.includes("Do not infer"))).toBe(true);
  });
  it("filters by status, district and search query", () => {
    const records = [
      { ...valid, district: "North", title: "Route A" },
      { ...valid, noticeIdentifier: "N-2", district: "South", title: "Route B", noticeStatus: "final" }
    ];
    expect(filterNotices(records, { status: "open-for-objection", district: "north", query: "route a" })).toHaveLength(1);
  });
  it("detects overlapping stop identifiers without deciding a legal conflict", () => {
    const overlaps = findOverlappingRoutes([
      { noticeIdentifier: "A", stopIds: ["central", "market"] },
      { noticeIdentifier: "B", stopIds: ["MARKET", "station"] }
    ]);
    expect(overlaps[0].sharedStops).toEqual(["market"]);
  });
  it("requires privacy review before the response checklist is ready", () => {
    expect(buildObjectionChecklist(valid).ready).toBe(false);
    expect(buildObjectionChecklist({ ...valid, impactSummary: "Access impact", privacyReviewed: true }).ready).toBe(true);
  });
  it("provides a broad scenario matrix for cross-boundary review", () => {
    expect(NOTICE_SCENARIO_PLAYBOOK.length).toBeGreaterThanOrEqual(75);
    expect(new Set(NOTICE_SCENARIO_PLAYBOOK.map(item => item.id)).size).toBe(NOTICE_SCENARIO_PLAYBOOK.length);
  });
});
