import { z } from "zod";

const openLibraryResponseSchema = z.object({
  numFound: z.number().optional(),
  num_found: z.number().optional(),
  docs: z
    .array(
      z.object({
        key: z.string(),
        title: z.string(),
        author_name: z.array(z.string()).optional(),
        publisher: z.array(z.string()).optional(),
      }),
    )
    .default([]),
});

export type BookSearchResult = {
  id: string;
  title: string;
  author: string;
  publisher: string;
};

export type BookSearchPage = {
  results: BookSearchResult[];
  total: number;
  query: string;
};

export const BOOK_SEARCH_PAGE_SIZE = 10;

function choosePublisher(publishers: string[] = []) {
  const japanesePublisher = publishers.find((publisher) =>
    /[\u3040-\u30ff\u3400-\u9fff]/u.test(publisher),
  );
  return japanesePublisher ?? publishers[0] ?? "";
}

async function requestBooks(
  query: string,
  page: number,
  signal?: AbortSignal,
): Promise<BookSearchPage> {
  const params = new URLSearchParams({
    q: query,
    fields: "key,title,author_name,publisher",
    limit: BOOK_SEARCH_PAGE_SIZE.toString(),
    page: page.toString(),
  });
  const response = await fetch(
    `https://openlibrary.org/search.json?${params.toString()}`,
    { signal },
  );
  if (!response.ok) throw new Error(`書籍情報を取得できませんでした（${response.status}）。`);

  const parsed = openLibraryResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("書籍情報の形式が正しくありません。");

  return {
    results: parsed.data.docs.map(({ key, title, author_name, publisher }) => ({
      id: key,
      title,
      author: author_name?.join("、") ?? "",
      publisher: choosePublisher(publisher),
    })),
    total: parsed.data.numFound ?? parsed.data.num_found ?? parsed.data.docs.length,
    query,
  };
}

export async function searchBooksByTitle(
  title: string,
  signal?: AbortSignal,
): Promise<BookSearchPage> {
  const specialCharacters = new Set([
    "+",
    "-",
    "&",
    "|",
    "!",
    "(",
    ")",
    "{",
    "}",
    "[",
    "]",
    "^",
    '"',
    "~",
    "*",
    "?",
    ":",
    "\\",
    "/",
  ]);
  const terms = title
    .split(/\s+/)
    .filter(Boolean)
    .map((term) =>
      Array.from(term)
        .map((character) =>
          specialCharacters.has(character) ? `\\${character}` : character,
        )
        .join(""),
    );
  const partialTitleQuery = terms
    .map((term) => `title:*${term}*`)
    .join(" AND ");
  const titleMatches = await requestBooks(partialTitleQuery, 1, signal);
  if (titleMatches.results.length > 0) return titleMatches;

  // Fall back to the broader index when the title field has no partial match.
  return requestBooks(title, 1, signal);
}

export function loadMoreBooks(
  query: string,
  page: number,
  signal?: AbortSignal,
) {
  return requestBooks(query, page, signal);
}
