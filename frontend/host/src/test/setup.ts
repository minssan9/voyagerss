import { beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { config } from '@vue/test-utils';
import {
    Quasar,
    QBtn,
    QInput,
    QCard,
    QCardSection,
    QCardActions,
    QTable,
    QTh,
    QTd,
    QTr,
    QLayout,
    QPageContainer,
    QPage,
    QBtnToggle,
    QBanner,
    QIcon,
    QChip,
    QList,
    QItem,
    QItemSection,
    QDialog,
    ClosePopup,
    Notify
} from 'quasar';

// Mock Window matchMedia
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // deprecated
        removeListener: vi.fn(), // deprecated
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

// Mock ResizeObserver / IntersectionObserver for jsdom (required by Quasar >=2.32)
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
}
if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class IntersectionObserver {
        readonly root = null;
        readonly rootMargin = '';
        readonly thresholds = [];
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() { return []; }
    } as unknown as typeof IntersectionObserver;
}

// Configure global test environment
config.global.plugins = [[Quasar, { plugins: { Notify } }]];

config.global.components = {
    QBtn,
    QInput,
    QCard,
    QCardSection,
    QCardActions,
    QTable,
    QTh,
    QTd,
    QTr,
    QLayout,
    QPageContainer,
    QPage,
    QBtnToggle,
    QBanner,
    QIcon,
    QChip,
    QList,
    QItem,
    QItemSection,
    QDialog
};

config.global.directives = {
    ClosePopup
};
