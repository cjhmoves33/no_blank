export const SUBJECTS = [{ slug: "room", name: "방" }] as const;

type Subject = (typeof SUBJECTS)[number]["slug"];

export function subjectOf(slug: string): Subject | undefined {
  return SUBJECTS.find((subject) => subject.slug === slug)?.slug;
}
