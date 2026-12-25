interface ArTryonPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ArTryonPage({ params }: ArTryonPageProps) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-2xl font-semibold text-primary">SCR-09: AR Overlay Webcam ({slug})</h1>
      <p className="mt-2 text-sm text-muted-foreground">Phase 0 skeleton — Owner: Trương Huy Đồng.</p>
    </main>
  );
}
