/**
 * Helper to smoothly scroll the next card into the exact viewport position
 * of the currently clicked card element.
 */
export const scrollToNextCard = (currentCardElement: HTMLElement | null) => {
    if (!currentCardElement) return;

    // Find the nearest scrollable container
    let scrollContainer: HTMLElement | null = currentCardElement.closest('main');
    if (!scrollContainer) {
        scrollContainer = currentCardElement.closest('.overflow-y-auto') || document.documentElement;
    }
    if (!scrollContainer) return;

    const cardSelector = '[data-card-item="true"]';
    const allCards = Array.from(scrollContainer.querySelectorAll(cardSelector)) as HTMLElement[];
    const currentIndex = allCards.indexOf(currentCardElement);

    if (currentIndex !== -1 && currentIndex < allCards.length - 1) {
        const nextCard = allCards[currentIndex + 1];
        if (nextCard) {
            const currentRect = currentCardElement.getBoundingClientRect();
            const nextRect = nextCard.getBoundingClientRect();
            const delta = nextRect.top - currentRect.top;

            scrollContainer.scrollBy({
                top: delta,
                behavior: 'smooth'
            });
        }
    }
};

export interface LastCardEntry {
    cardId: string;
    text?: string;
}

export interface LastCardState {
    lastTab: string;
    byTab: Record<string, LastCardEntry>;
}

/**
 * Load saved last-read card state from localStorage safely.
 */
export const loadLastCardState = (storageKey: string): LastCardState => {
    try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return {
                    lastTab: typeof parsed.lastTab === 'string' ? parsed.lastTab : '',
                    byTab: parsed.byTab && typeof parsed.byTab === 'object' ? parsed.byTab : {}
                };
            }
        }
    } catch {}
    return { lastTab: '', byTab: {} };
};

/**
 * Save the last tapped card id (and optional text fallback) per tab/category.
 */
export const saveLastCard = (
    storageKey: string,
    tabKey: string,
    cardId: string | number,
    text?: string
) => {
    try {
        const state = loadLastCardState(storageKey);
        const next: LastCardState = {
            lastTab: String(tabKey),
            byTab: {
                ...state.byTab,
                [String(tabKey)]: {
                    cardId: String(cardId),
                    ...(text ? { text: text.trim().slice(0, 80) } : {})
                }
            }
        };
        localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
};

/**
 * Instantly position the scrollable container directly on the target card element
 * with zero animation/flicker. Tall cards align to their top edge; normal cards
 * center cleanly inside the visible viewport.
 */
export const scrollCardIntoViewInstant = (
    container: HTMLElement | null,
    targetEl: HTMLElement | null
): boolean => {
    if (!container || !targetEl) return false;

    const containerRect = container.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const topPadding = 16;

    const targetTopInsideContainer = targetRect.top - containerRect.top + container.scrollTop;
    const isTallCard = targetRect.height >= containerRect.height * 0.72;

    const desiredScrollTop = isTallCard
        ? Math.max(0, targetTopInsideContainer - topPadding)
        : Math.max(0, targetTopInsideContainer - (containerRect.height - targetRect.height) / 2);

    try {
        container.scrollTo({ top: desiredScrollTop, behavior: 'instant' as ScrollBehavior });
    } catch {
        container.scrollTop = desiredScrollTop;
    }
    // Guarantee synchronous update in older Android WebViews
    container.scrollTop = desiredScrollTop;
    return true;
};

