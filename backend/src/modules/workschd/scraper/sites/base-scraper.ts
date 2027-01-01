import axios, { AxiosResponse } from 'axios';
import { HTMLElement, parse } from 'node-html-parser';
import { ScrapedFuneral, ScrapeResult } from '../types';
import { configService } from '../../../../config/config-service';

export interface HtmlSelection {
  readonly length: number;
  each(fn: (index: number, el: HTMLElement) => void): HtmlSelection;
  find(selector: string): HtmlSelection;
  first(): HtmlSelection;
  get(index: number): HTMLElement | undefined;
  toArray(): HTMLElement[];
  text(): string;
}

function wrapImplicitTbody(root: HTMLElement): void {
  for (const table of root.querySelectorAll('table')) {
    const directRows = table.childNodes.filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement && node.rawTagName.toLowerCase() === 'tr'
    );
    if (directRows.length === 0) continue;
    const tbody = parse('<tbody></tbody>').querySelector('tbody');
    if (!tbody) continue;
    for (const row of directRows) {
      row.remove();
      tbody.appendChild(row);
    }
    table.appendChild(tbody);
  }
}

function createSelection(elements: HTMLElement[]): HtmlSelection {
  const selection: HtmlSelection = {
    get length() {
      return elements.length;
    },
    each(fn) {
      elements.forEach((el, idx) => fn(idx, el));
      return selection;
    },
    find(selector: string) {
      const found: HTMLElement[] = [];
      const seen = new Set<HTMLElement>();
      for (const el of elements) {
        for (const match of el.querySelectorAll(selector)) {
          if (!seen.has(match)) {
            seen.add(match);
            found.push(match);
          }
        }
      }
      return createSelection(found);
    },
    first() {
      return createSelection(elements.length > 0 ? [elements[0]] : []);
    },
    get(index: number) {
      return elements[index];
    },
    toArray() {
      return [...elements];
    },
    text() {
      return elements.map((el) => el.text).join('');
    },
  };
  return selection;
}

export function loadHtml(html: string): (input: string | HTMLElement | undefined | null) => HtmlSelection {
  const root = parse(html);
  wrapImplicitTbody(root);
  return (input) => {
    if (!input) return createSelection([]);
    if (typeof input === 'string') {
      return createSelection(root.querySelectorAll(input));
    }
    return createSelection([input]);
  };
}

export abstract class BaseScraper {
  abstract readonly funeralHomeName: string;
  abstract readonly funeralHomeUrl: string;
  abstract readonly region: 'INCHEON' | 'BUCHEON';

  /** Override to provide the specific listing URL if different from funeralHomeUrl */
  get listingUrl(): string {
    return this.funeralHomeUrl;
  }

  abstract parse(html: string): ScrapedFuneral[];

  async run(): Promise<ScrapeResult> {
    try {
      const listingUrl = this.getEffectiveListingUrl();
      const html = await this.fetchHtml(listingUrl);
      const funerals = this.parse(html);
      return {
        funeralHomeName: this.funeralHomeName,
        funeralHomeUrl: this.funeralHomeUrl,
        region: this.region,
        funerals
      };
    } catch (error: any) {
      console.error(`[${this.funeralHomeName}] Scrape error:`, error.message);
      return {
        funeralHomeName: this.funeralHomeName,
        funeralHomeUrl: this.funeralHomeUrl,
        region: this.region,
        funerals: [],
        error: error.message
      };
    }
  }

  protected async fetchHtml(url: string): Promise<string> {
    const candidates = this.buildCandidateUrls(url);
    let lastError: any = null;
    let response: AxiosResponse<ArrayBuffer> | null = null;

    for (const candidate of candidates) {
      try {
        response = await this.requestHtml(candidate);
        break;
      } catch (error: any) {
        lastError = error;
      }
    }

    if (!response) {
      throw lastError;
    }

    // Try UTF-8 first; if garbled, decode as EUC-KR
    const buffer = Buffer.from(response.data);
    const utf8 = buffer.toString('utf-8');

    // Detect EUC-KR by looking for charset in meta or HTTP header
    const contentType = String(response.headers['content-type'] ?? '');
    const isEucKr =
      contentType.toLowerCase().includes('euc-kr') ||
      utf8.toLowerCase().includes('euc-kr') ||
      utf8.toLowerCase().includes('ks_c_5601');

    if (isEucKr) {
      // Node.js doesn't natively decode EUC-KR — use iconv-lite if available
      try {
        const iconv = require('iconv-lite');
        return iconv.decode(buffer, 'EUC-KR');
      } catch {
        return utf8; // fallback
      }
    }

    return utf8;
  }

  protected load(html: string): ReturnType<typeof loadHtml> {
    return loadHtml(html);
  }

  protected now(): string {
    return new Date().toISOString();
  }

  protected makeRecord(overrides: Partial<ScrapedFuneral> & { deceasedName: string }): ScrapedFuneral {
    return {
      funeralHomeName: this.funeralHomeName,
      funeralHomeUrl: this.funeralHomeUrl,
      region: this.region,
      scrapedAt: this.now(),
      ...overrides
    };
  }

  private async requestHtml(url: string): Promise<AxiosResponse<ArrayBuffer>> {
    return axios.get<ArrayBuffer>(url, {
      timeout: 25000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive'
      },
      responseType: 'arraybuffer'
    });
  }

  private toHttpFallbackUrl(url: string): string | null {
    if (!url.startsWith('https://')) {
      return null;
    }
    return `http://${url.slice('https://'.length)}`;
  }

  private buildCandidateUrls(url: string): string[] {
    const candidates: string[] = [];
    const pushUnique = (value: string | null) => {
      if (!value) return;
      if (!candidates.includes(value)) {
        candidates.push(value);
      }
    };

    pushUnique(url);
    pushUnique(this.toHttpFallbackUrl(url));
    pushUnique(this.removeWww(url));
    pushUnique(this.toHttpFallbackUrl(this.removeWww(url) || ''));

    return candidates;
  }

  private removeWww(url: string): string | null {
    if (!url.includes('://www.')) {
      return null;
    }
    return url.replace('://www.', '://');
  }

  private getEffectiveListingUrl(): string {
    const overrides = this.getListingUrlOverrides();
    return overrides[this.funeralHomeName] || this.listingUrl;
  }

  private getListingUrlOverrides(): Record<string, string> {
    const raw = configService.get('WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON');
    if (!raw) {
      return {};
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, string>;
      }
    } catch (error: any) {
      console.warn('[WorkschdScraper] Invalid WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON:', error?.message);
    }

    return {};
  }
}
