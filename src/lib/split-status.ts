export type EntryStub = { userId: string; status: "SUBMITTED" | "ON_LEAVE" };

/** Pure split used by the status board, reminder job and report. */
export function splitStatus<P extends { id: string }>(people: P[], entries: EntryStub[]) {
  const byUser = new Map(entries.map((e) => [e.userId, e.status]));
  const submitted: P[] = [];
  const onLeave: P[] = [];
  const pending: P[] = [];
  for (const p of people) {
    const status = byUser.get(p.id);
    if (status === "SUBMITTED") submitted.push(p);
    else if (status === "ON_LEAVE") onLeave.push(p);
    else pending.push(p);
  }
  return { submitted, onLeave, pending };
}
