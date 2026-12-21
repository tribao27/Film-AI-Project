import { Workspace } from "@/components/workspace";
export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = await params;
  return (
    <Workspace id={id} key={id}>
      {children}
    </Workspace>
  );
}
