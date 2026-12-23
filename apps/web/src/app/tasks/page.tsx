import TaskBoard from "./task-board";

export default async function Tasks({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  return <TaskBoard initial={typeof project === "string" ? project : ""} />;
}
