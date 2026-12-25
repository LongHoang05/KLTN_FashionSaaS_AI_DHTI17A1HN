interface VtonTryonPageProps {
  params: Promise<{ slug: string }>;
}

export default async function VtonTryonPage({ params }: VtonTryonPageProps) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-primary">SCR-10: FASHN VTON v1.5 ({slug})</h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 0 skeleton — Owner: Nguyễn Đức Linh.</p>
    </main>
  );
}
