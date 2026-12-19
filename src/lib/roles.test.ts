import { describe, expect, it } from "vitest";
import { canActOn, canManage, needsApproval } from "./roles";

describe("roles", () => {
  it("admins and managers manage", () => {
    expect(canManage("admin")).toBe(true);
    expect(canManage("manager")).toBe(true);
    expect(canManage("member")).toBe(false);
  });
  it("only members need approval, and only when the group asks for it", () => {
    expect(needsApproval({ requireApproval: true }, "member")).toBe(true);
    expect(needsApproval({ requireApproval: true }, "manager")).toBe(false);
    expect(needsApproval({ requireApproval: false }, "member")).toBe(false);
  });
  it("managers can't act on admins", () => {
    expect(canActOn("manager", "admin")).toBe(false);
    expect(canActOn("manager", "member")).toBe(true);
    expect(canActOn("admin", "admin")).toBe(true);
    expect(canActOn("member", "member")).toBe(false);
  });
});
