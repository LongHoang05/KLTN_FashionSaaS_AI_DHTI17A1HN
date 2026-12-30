'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Box,
  Camera,
  Check,
  Database,
  FileText,
  RefreshCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { StylistProductCard } from '@kltn/contracts/sse-events';
import { ProductArtwork } from '@/components/storefront/product-artwork';
import { addToTenantCart } from '@/lib/cart-storage';
import { getOrCreateAnonSessionId } from '@/lib/consent-storage';
import { formatVnd, isProductArReady, supportsVirtualTryOn } from '@/lib/format';
import { fetchStorefrontCatalog } from '@/lib/storefront-client';
import type { StorefrontProductSummary } from '@/lib/storefront-types';

export interface AiStylistDrawerProps {
  open: boolean;
  onClose: () => void;
  tenantSlug: string;
  shopName: string;
  exchangeWindowDays?: number;
  shippingPolicyNote?: string;
}

interface CitationItem {
  documentName: string;
  pageNumber: number;
  excerpt: string;
}

interface RecommendedItem {
  productId: string;
  slug: string;
  name: string;
  priceVnd: number;
  thumbnailUrl: string | null;
  availableQty: number;
  garmentCategory: 'TOP' | 'BOTTOM' | 'ONE_PIECE' | 'OTHER';
  supportsTryon: boolean;
  arReady: boolean;
  recommendedSize?: string;
  colors: Array<{ name: string; hex: string | null }>;
  sizes: string[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolBadges?: string[];
  citations?: CitationItem[];
  products?: RecommendedItem[];
  isStreaming?: boolean;
  isFallback?: boolean;
  disclaimer?: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function fromSseProductCard(card: StylistProductCard): RecommendedItem {
  return {
    productId: card.productId,
    slug: card.slug,
    name: card.name,
    priceVnd: card.priceVnd,
    thumbnailUrl: card.thumbnailUrl || null,
    availableQty: card.availableQty,
    garmentCategory: card.arReady ? 'TOP' : 'OTHER',
    supportsTryon: card.arReady,
    arReady: card.arReady,
    recommendedSize: card.recommendedSize,
    colors: [],
    sizes: card.recommendedSize ? [card.recommendedSize] : ['Freesize'],
  };
}

function fromCatalogProduct(product: StorefrontProductSummary): RecommendedItem {
  const canTryOn = supportsVirtualTryOn(product);
  return {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    priceVnd: product.minPriceVnd,
    thumbnailUrl: product.primaryImage,
    availableQty: product.totalAvailableQty,
    garmentCategory: product.garmentCategory,
    supportsTryon: canTryOn,
    arReady: canTryOn && isProductArReady(product.arReady, product.garmentCategory, canTryOn),
    colors: product.colors,
    sizes: product.sizes.length > 0 ? product.sizes : ['Freesize'],
  };
}

interface RecommendationCardProps {
  tenantSlug: string;
  item: RecommendedItem;
  onNavigate?: () => void;
}

function StylistRecommendationCard({ tenantSlug, item, onNavigate }: RecommendationCardProps) {
  const [selectedColor, setSelectedColor] = useState(item.colors[0]?.name ?? 'Mặc định');
  const [selectedSize, setSelectedSize] = useState(
    item.recommendedSize ?? item.sizes[0] ?? 'Freesize',
  );
  const [added, setAdded] = useState(false);

  const canTryOn = item.supportsTryon;
  const showAr = canTryOn && item.arReady;
  const inStock = item.availableQty > 0;

  function handleConfirmAdd() {
    if (!inStock) return;
    addToTenantCart(tenantSlug, {
      variantId: `${item.productId}:${selectedColor}:${selectedSize}`,
      productId: item.productId,
      productSlug: item.slug,
      productName: item.name,
      sku: item.slug.toUpperCase(),
      colorName: selectedColor,
      colorHex: item.colors.find((c) => c.name === selectedColor)?.hex ?? null,
      size: selectedSize,
      priceVnd: item.priceVnd,
      qty: 1,
      maxQty: item.availableQty,
      thumbnailUrl: item.thumbnailUrl,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <article className="flex flex-col gap-3 rounded-[8px] border border-border bg-surface p-3.5">
      <div className="flex items-start gap-3">
        <Link
          href={`/s/${tenantSlug}/products/${item.slug}`}
          onClick={onNavigate}
          className="relative h-20 w-16 shrink-0 overflow-hidden rounded-[4px] border border-border bg-surface-subtle"
        >
          <ProductArtwork name={item.name} imageSrc={item.thumbnailUrl} />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            {showAr ? (
              <span className="inline-flex items-center rounded-[4px] bg-accent px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-foreground">
                AR
              </span>
            ) : (
              <span />
            )}
            <span
              className={`font-mono text-[11px] tabular-nums ${
                inStock ? 'text-success' : 'text-danger'
              }`}
            >
              {inStock ? `Còn ${item.availableQty} sp` : 'Hết hàng'}
            </span>
          </div>

          <Link
            href={`/s/${tenantSlug}/products/${item.slug}`}
            onClick={onNavigate}
            className="line-clamp-2 text-sm font-medium leading-snug text-foreground transition-colors hover:text-primary"
          >
            {item.name}
          </Link>
          <p className="font-mono text-[13px] font-semibold tabular-nums text-foreground">
            {formatVnd(item.priceVnd)}
          </p>
        </div>
      </div>

      {/* Color & Size Selectors */}
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label={`Chọn màu cho ${item.name}`}
          value={selectedColor}
          onChange={(e) => setSelectedColor(e.target.value)}
          className="h-9 rounded-[6px] border border-border bg-surface-subtle px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          {item.colors.length > 0 ? (
            item.colors.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))
          ) : (
            <option value="Mặc định">Mặc định</option>
          )}
        </select>

        <select
          aria-label={`Chọn size cho ${item.name}`}
          value={selectedSize}
          onChange={(e) => setSelectedSize(e.target.value)}
          className="h-9 rounded-[6px] border border-border bg-surface-subtle px-2.5 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        >
          {item.sizes.map((s) => (
            <option key={s} value={s}>
              {s === 'Freesize' ? 'Free size' : `Size ${s}`}
            </option>
          ))}
        </select>
      </div>

      {/* Explicit user confirmation before adding to cart (BR-AI-03) */}
      <div className="flex items-center gap-2">
        {showAr ? (
          <Link
            href={`/s/${tenantSlug}/tryon/ar?product=${encodeURIComponent(item.slug)}`}
            onClick={onNavigate}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-[6px] border border-accent bg-surface px-2.5 text-xs font-medium text-accent transition-colors hover:bg-surface-subtle"
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử AR</span>
          </Link>
        ) : null}

        <button
          type="button"
          disabled={!inStock}
          onClick={handleConfirmAdd}
          className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-primary bg-surface px-3 py-1.5 text-[13px] font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          {added ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Đã thêm vào giỏ</span>
            </>
          ) : (
            <span>Xác nhận thêm vào giỏ</span>
          )}
        </button>
      </div>
    </article>
  );
}

export function AiStylistDrawer({
  open,
  onClose,
  tenantSlug,
  shopName,
  exchangeWindowDays = 7,
  shippingPolicyNote = 'Đổi size theo chính sách của cửa hàng.',
}: AiStylistDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionMode, setConnectionMode] = useState<'ready' | 'sse' | 'fallback'>('ready');
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const quickPrompts = [
    'Phối đồ đi làm dưới 1,5tr',
    'Tìm áo linen size M còn hàng',
    `Chính sách đổi size ${exchangeWindowDays} ngày`,
  ];

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsStreaming(false);
    setConnectionMode('ready');
  }, []);

  const runLocalFallbackReply = useCallback(
    async (queryText: string, assistantId: string) => {
      const { products } = await fetchStorefrontCatalog(tenantSlug);
      const norm = normalizeVietnamese(queryText);

      const isPolicyQuery =
        norm.includes('doi size') ||
        norm.includes('chinh sach') ||
        norm.includes('van chuyen') ||
        norm.includes('ship');

      // Rank catalog items honestly by keyword overlap, keeping in-stock items first
      const inStock = products.filter((p) => p.totalAvailableQty > 0);
      const tokens = norm.split(/\s+/).filter((t) => t.length >= 2);
      const matched = inStock.filter((p) => {
        const hay = normalizeVietnamese(
          `${p.name} ${p.category.name} ${p.colors.map((c) => c.name).join(' ')}`,
        );
        return tokens.some((tok) => hay.includes(tok));
      });

      const candidates = (matched.length > 0 ? matched : inStock).slice(0, 3);
      // Ensure outfit suggestion includes an accessory if available and not policy-only
      if (!isPolicyQuery && candidates.length < 3) {
        const accessory = inStock.find(
          (p) => !supportsVirtualTryOn(p) && !candidates.some((c) => c.id === p.id),
        );
        if (accessory) candidates.push(accessory);
      }

      const recommended = isPolicyQuery ? [] : candidates.slice(0, 2).map(fromCatalogProduct);
      const totalVnd = recommended.reduce((sum, item) => sum + item.priceVnd, 0);

      const replyText = isPolicyQuery
        ? `Thông tin cửa hàng ${shopName}: hỗ trợ đổi size trong ${exchangeWindowDays} ngày. ${shippingPolicyNote} (Lưu ý: AI Stylist Ollama + RAG PDF chưa kết nối nên chưa có trích dẫn số trang PDF.)`
        : recommended.length > 0
          ? `Hiện AI Service (Ollama Qwen + Hybrid RAG) chưa kết nối nên mình gợi ý nhanh từ danh mục & tồn kho thực tế của ${shopName}: ${recommended.map((r) => `${r.name} (${formatVnd(r.priceVnd)})`).join(' + ')}, tổng ${formatVnd(totalVnd)}. Bạn cần bấm "Xác nhận thêm vào giỏ" để lưu vào giỏ hàng.`
          : `Chưa tìm thấy sản phẩm còn hàng phù hợp trong danh mục của ${shopName}. Bạn thử nhập từ khóa khác như "áo sơ mi", "quần tây", "túi tote" hoặc "đồng hồ".`;

      setConnectionMode('fallback');
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                content: replyText,
                toolBadges: ['Fallback: tra cứu danh mục & tồn kho cục bộ (chưa kết nối Ollama/RAG)'],
                products: recommended,
                isStreaming: false,
                isFallback: true,
              }
            : msg,
        ),
      );
    },
    [tenantSlug, shopName, exchangeWindowDays, shippingPolicyNote],
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isStreaming) return;

      const userMsg: ChatMessage = {
        id: makeId('usr'),
        role: 'user',
        content: text,
      };
      const assistantId = makeId('ast');
      const placeholderMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        toolBadges: [],
        citations: [],
        products: [],
        isStreaming: true,
      };

      setInput('');
      setMessages((prev) => [...prev, userMsg, placeholderMsg]);
      setIsStreaming(true);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const anonSessionId = getOrCreateAnonSessionId();
        const response = await fetch('/api/v1/stylist/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Slug': tenantSlug,
            'X-Session-Id': anonSessionId,
          },
          body: JSON.stringify({
            anonSessionId,
            message: text,
          }),
          signal: controller.signal,
        });

        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !response.body || !contentType.includes('text/event-stream')) {
          await runLocalFallbackReply(text, assistantId);
          return;
        }

        setConnectionMode('sse');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';

          for (const block of blocks) {
            const lines = block.split('\n');
            let eventName = 'message';
            let dataRaw = '';
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataRaw += line.slice(5).trim();
              }
            }
            if (!dataRaw) continue;

            try {
              const payload = JSON.parse(dataRaw) as Record<string, unknown>;
              setMessages((prev) =>
                prev.map((msg) => {
                  if (msg.id !== assistantId) return msg;
                  if (eventName === 'token' && typeof payload.delta === 'string') {
                    return { ...msg, content: msg.content + payload.delta };
                  }
                  if (eventName === 'tool_call' && typeof payload.name === 'string') {
                    const nextBadges = [...(msg.toolBadges ?? [])];
                    const label = `Tool: ${payload.name}`;
                    if (!nextBadges.includes(label)) nextBadges.push(label);
                    return { ...msg, toolBadges: nextBadges };
                  }
                  if (
                    eventName === 'citation' &&
                    typeof payload.documentName === 'string' &&
                    typeof payload.pageNumber === 'number'
                  ) {
                    const nextCitations: CitationItem[] = [
                      ...(msg.citations ?? []),
                      {
                        documentName: payload.documentName,
                        pageNumber: payload.pageNumber,
                        excerpt: typeof payload.excerpt === 'string' ? payload.excerpt : '',
                      },
                    ];
                    return { ...msg, citations: nextCitations };
                  }
                  if (eventName === 'product_cards' && Array.isArray(payload.items)) {
                    const mapped = (payload.items as StylistProductCard[]).map(fromSseProductCard);
                    return { ...msg, products: mapped };
                  }
                  if (eventName === 'fallback' && Array.isArray(payload.items)) {
                    const mapped = (payload.items as StylistProductCard[]).map(fromSseProductCard);
                    return {
                      ...msg,
                      content:
                        typeof payload.message === 'string' ? payload.message : msg.content,
                      products: mapped,
                      isFallback: true,
                    };
                  }
                  if (eventName === 'done') {
                    return {
                      ...msg,
                      isStreaming: false,
                      disclaimer:
                        typeof payload.disclaimer === 'string' ? payload.disclaimer : undefined,
                    };
                  }
                  if (eventName === 'error') {
                    return {
                      ...msg,
                      content:
                        typeof payload.message === 'string'
                          ? payload.message
                          : 'Đã có lỗi khi phản hồi từ AI Stylist.',
                      isStreaming: false,
                      isFallback: true,
                    };
                  }
                  return msg;
                }),
              );
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }

        setMessages((prev) =>
          prev.map((msg) => (msg.id === assistantId ? { ...msg, isStreaming: false } : msg)),
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          await runLocalFallbackReply(text, assistantId);
        }
      } finally {
        setIsStreaming(false);
      }
    },
    [isStreaming, tenantSlug, runLocalFallbackReply],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Scrim Overlay */}
      <div
        className="fixed inset-0 bg-foreground/25"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Right-Side AI Stylist Drawer (460px desktop, full screen mobile) */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-stylist-title"
        className="relative z-10 flex h-full w-full flex-col border-l border-border bg-surface shadow-md sm:w-[440px] lg:w-[460px]"
      >
        {/* Drawer Header */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-accent text-accent-foreground">
              <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="ai-stylist-title" className="text-[15px] font-semibold text-foreground">
                AI Stylist
              </h2>
              <p className="flex items-center gap-1.5 truncate font-mono text-[11px] text-accent">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span>
                  {connectionMode === 'sse'
                    ? 'Trực tuyến · Qwen 2.5 + Hybrid RAG'
                    : connectionMode === 'fallback'
                      ? 'Fallback cục bộ · chờ Ollama/RAG'
                      : 'Sẵn sàng · Qwen 2.5 + Hybrid RAG'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 whitespace-nowrap rounded-[6px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle"
            >
              <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cuộc trò chuyện mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng AI Stylist"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] text-foreground transition-colors hover:bg-surface-subtle"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* 3 Quick Prompt Chips */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-surface-subtle px-4 py-2.5 sm:px-5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() => void sendMessage(prompt)}
              className="cursor-pointer whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] text-foreground transition-colors hover:border-primary disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Conversation Area */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 pb-6 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                Chào bạn đến với {shopName} 👋
              </p>
              <p className="leading-relaxed">
                Hãy mô tả dịp mặc, ngân sách, size hoặc hỏi chính sách đổi trả. AI Stylist sẽ tra
                cứu tồn kho thực tế và gợi ý phối cả quần áo lẫn giày dép, túi xách, đồng hồ &amp;
                trang sức.
              </p>
              <p className="font-mono text-[11px] text-accent">
                Gợi ý chỉ được thêm vào giỏ khi bạn bấm nút xác nhận (BR-AI-03).
              </p>
            </div>
          ) : null}

          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-[8px] bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex flex-col gap-3">
                {/* Tool Lookup / Fallback Status Chips */}
                {msg.toolBadges && msg.toolBadges.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.toolBadges.map((badge) => (
                      <div
                        key={badge}
                        className="inline-flex w-fit items-center gap-1.5 rounded-[6px] border border-border bg-surface-subtle px-3 py-1.5 font-mono text-[11px] text-muted-foreground"
                      >
                        <Database className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                        <span>{badge}</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* AI Reply Bubble + Real PDF Citations */}
                <div className="flex flex-col gap-2 rounded-[8px] border border-border bg-surface-subtle p-3.5 text-sm leading-relaxed text-foreground">
                  <p className="whitespace-pre-wrap">
                    {msg.content || (msg.isStreaming ? 'Đang tra cứu dữ liệu cửa hàng...' : '')}
                    {msg.isStreaming ? (
                      <span
                        aria-hidden="true"
                        className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-accent align-middle"
                      />
                    ) : null}
                  </p>

                  {msg.citations && msg.citations.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.citations.map((cite, idx) => (
                        <span
                          key={`${cite.documentName}-${cite.pageNumber}-${idx}`}
                          title={cite.excerpt}
                          className="inline-flex w-fit items-center gap-1.5 rounded-[4px] border border-border bg-surface px-2.5 py-1 font-mono text-[11px] text-accent"
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {cite.documentName} · Trang {cite.pageNumber}
                          </span>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Product Recommendation Cards */}
                {msg.products && msg.products.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    {msg.products.map((item) => (
                      <StylistRecommendationCard
                        key={item.productId}
                        tenantSlug={tenantSlug}
                        item={item}
                        onNavigate={onClose}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ),
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Chat Composer Footer */}
        <footer className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface p-4">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <Link
              href={`/s/${tenantSlug}/products`}
              onClick={onClose}
              title="Tìm bằng ảnh FashionCLIP"
              aria-label="Mở tìm kiếm bằng ảnh FashionCLIP"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface-subtle text-accent transition-colors hover:bg-surface"
            >
              <Camera className="h-5 w-5" aria-hidden="true" />
            </Link>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi thêm về size, chất liệu hoặc dịp mặc..."
              aria-label="Nhập câu hỏi cho AI Stylist"
              className="min-h-11 flex-1 rounded-[6px] border border-border bg-surface-subtle px-3.5 py-2 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />

            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </form>

          <p className="text-center font-mono text-[11px] text-muted-foreground">
            Tư vấn do AI tự host đề xuất dựa trên dữ liệu shop (Luật 134/2025/QH15 · BR-AI-03)
          </p>
        </footer>
      </aside>
    </div>
  );
}
