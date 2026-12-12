/**
 * Phase 0 Security TDD Specification Matrix for Kare Stüdyo Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: "PERMISSION_DENIED";
  guardRule: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: "Unauthenticated project read",
    collection: "projects/proj_1",
    operation: "get",
    auth: null,
    expectedResult: "PERMISSION_DENIED",
    guardRule: "isVerifiedUser()",
  },
  {
    id: 2,
    name: "Unverified email project create",
    collection: "projects/proj_1",
    operation: "create",
    auth: { uid: "user_a", email_verified: false },
    payload: { ownerId: "user_a", name: "Test" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "request.auth.token.email_verified == true",
  },
  {
    id: 3,
    name: "Owner identity spoofing",
    collection: "projects/proj_1",
    operation: "create",
    auth: { uid: "attacker", email_verified: true },
    payload: { ownerId: "victim", name: "Hijack" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "data.ownerId == request.auth.uid",
  },
  {
    id: 4,
    name: "Shadow field injection on create",
    collection: "projects/proj_1",
    operation: "create",
    auth: { uid: "user_a", email_verified: true },
    payload: { ownerId: "user_a", isAdmin: true },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "data.keys().hasOnly([...])",
  },
  {
    id: 5,
    name: "Oversized path ID poisoning",
    collection: `projects/${"a".repeat(200)}`,
    operation: "create",
    auth: { uid: "user_a", email_verified: true },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "isValidId(projectId)",
  },
  {
    id: 6,
    name: "Orphaned content item targeting foreign project",
    collection: "contentItems/item_1",
    operation: "create",
    auth: { uid: "user_a", email_verified: true },
    payload: { ownerId: "user_a", projectId: "foreign_proj" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "isOwnedProject(incoming().projectId)",
  },
  {
    id: 7,
    name: "Cross-tenant list scraping",
    collection: "contentItems",
    operation: "list",
    auth: { uid: "user_b", email_verified: true },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "existing().ownerId == request.auth.uid",
  },
  {
    id: 8,
    name: "Immutable projectId tampering on update",
    collection: "contentItems/item_1",
    operation: "update",
    auth: { uid: "user_a", email_verified: true },
    payload: { projectId: "proj_2" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "incoming().projectId == existing().projectId",
  },
  {
    id: 9,
    name: "Client timestamp forgery",
    collection: "projects/proj_1",
    operation: "create",
    auth: { uid: "user_a", email_verified: true },
    payload: { createdAt: "2020-01-01T00:00:00Z" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "incoming().createdAt == request.time",
  },
  {
    id: 10,
    name: "Terminal published content mutation",
    collection: "contentItems/published_1",
    operation: "update",
    auth: { uid: "user_a", email_verified: true },
    payload: { status: "approved" },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "existing().status != 'published'",
  },
  {
    id: 11,
    name: "Value type poisoning on whitelisted field",
    collection: "contentItems/item_1",
    operation: "update",
    auth: { uid: "user_a", email_verified: true },
    payload: { status: 9999 },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "isValidContentItem(incoming())",
  },
  {
    id: 12,
    name: "Hashtag list overflow DoS",
    collection: "contentItems/item_1",
    operation: "create",
    auth: { uid: "user_a", email_verified: true },
    payload: { hashtags: Array.from({ length: 40 }, (_, i) => `#tag${i}`) },
    expectedResult: "PERMISSION_DENIED",
    guardRule: "isValidStringList(data.hashtags, 25, 60)",
  },
];
