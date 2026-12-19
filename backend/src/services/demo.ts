import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Membership, User, Workspace, Meeting, Task } from "../models/index.js";
import { code, token } from "../middleware/auth.js";
export async function demo() {
  const expiresAt = new Date(Date.now() + 7200000);
  const date = (offset: number) =>
    new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  return mongoose.connection.transaction(async (session) => {
    const users = await User.insertMany(
      ["Harsh Patel", "Priya Shah", "Rahul Kumar", "Alex Chen"].map((name) => ({
        name,
        email: code() + "@demo.invalid",
        passwordHash: "disabled",
        expiresAt,
      })),
      { session },
    );
    const createdBy = users[0]._id;
    const workspaceId = (
      await new Workspace({
        name: "Orbit Studio",
        createdBy,
        invitationCode: code(),
        expiresAt,
      }).save({ session })
    )._id;
    await Membership.insertMany(
      users.map((u, i) => ({
        userId: u._id,
        workspaceId,
        role: i ? "MEMBER" : "ADMIN",
        expiresAt,
      })),
      { session },
    );
    const groups = [
      [
        "Beta launch review",
        "Invite 50 pilot customers before public release.",
        "Prepare the launch checklist",
        "Send pilot invitations",
        "Verify checkout on mobile",
        "Review the welcome email",
      ],
      [
        "Design sync",
        "Keep onboarding to three steps.",
        "Update the onboarding flow",
        "Check keyboard navigation",
        "Share the prototype",
        "Review signup copy",
      ],
      [
        "Engineering standup",
        "Ship the search improvements this sprint.",
        "Test search performance",
        "Add search analytics",
        "Document the new filters",
        "Resolve the indexing issue",
      ],
    ];
    for (const [i, [title, summary, ...titles]] of groups.entries()) {
      const tasks = titles.map((title, j) => {
        const owner = users[(i + j) % 4];
        return {
          title,
          assignedTo: owner._id,
          sourceText: owner.name + " will " + title.toLowerCase() + ".",
          dueDate: date(j - i),
          priority: ["HIGH", "MEDIUM", "LOW", "MEDIUM"][j],
          status: [
            "TODO",
            "IN_PROGRESS",
            "COMPLETED",
            i ? "COMPLETED" : "TODO",
          ][j],
          createdBy,
          workspaceId,
          expiresAt,
        };
      });
      const meeting = await new Meeting({
        title,
        summary,
        keyDecisions: [summary],
        originalNotes: [summary, ...tasks.map((t) => t.sourceText)].join("\n"),
        approvalId: randomUUID(),
        meetingDate: date(-i - 1),
        createdBy,
        workspaceId,
        expiresAt,
      }).save({ session });
      await Task.insertMany(
        tasks.map((t) => ({ ...t, meetingId: meeting._id })),
        { session },
      );
    }
    return { token: token(String(createdBy), true) };
  });
}
