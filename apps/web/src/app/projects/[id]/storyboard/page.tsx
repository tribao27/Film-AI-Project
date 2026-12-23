import Storyboard from "@/components/editor";

export default async function Board({ searchParams }: { searchParams: Promise<{ scene?: string }> }) {
  const { scene } = await searchParams;
  return <Storyboard key={scene} initialScene={scene} />;
}
