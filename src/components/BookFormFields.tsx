import { useEffect, useRef, useState } from "react";
import StarRating from "./StarRating";
import StatusTabs from "./StatusTabs";
import {
  loadMoreBooks,
  searchBooksByTitle,
  type BookSearchResult,
} from "../services/bookSearch";
import { bookFieldLabels, type BookFormState } from "../types/book";

type BookFormFieldsProps = {
  formState: BookFormState;
  onChange: <K extends keyof BookFormState>(
    field: K,
    value: BookFormState[K]
  ) => void;
  idPrefix: string;
  enableBookSearch?: boolean;
  autoSaveStatus?: AutoSaveStatus;
  onNoteEditComplete?: () => Promise<boolean>;
};

export type AutoSaveStatus = "idle" | "error";

const autoSaveStatusLabels: Record<AutoSaveStatus, string> = {
  idle: "",
  error: "保存できませんでした。入力内容を確認して、もう一度お試しください。",
};

function BookFormFields({
  formState,
  onChange,
  idPrefix,
  enableBookSearch = false,
  autoSaveStatus = "idle",
  onNoteEditComplete,
}: BookFormFieldsProps) {
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [isNoteExpanded, setIsNoteExpanded] = useState(false);
  const [bookSearchResults, setBookSearchResults] = useState<BookSearchResult[]>([]);
  const [bookSearchMessage, setBookSearchMessage] = useState("");
  const [isSearchingBooks, setIsSearchingBooks] = useState(false);
  const [bookSearchTotal, setBookSearchTotal] = useState(0);
  const [isLoadingMoreBooks, setIsLoadingMoreBooks] = useState(false);
  const searchRequestRef = useRef<AbortController | null>(null);
  const bookSearchButtonRef = useRef<HTMLButtonElement>(null);
  const activeBookSearchRef = useRef({ query: "", nextPage: 2 });

  const handleBookSearch = async () => {
    const title = formState.title.trim();
    if (!title) {
      setBookSearchMessage("タイトルを入力してください。");
      setBookSearchResults([]);
      return;
    }

    searchRequestRef.current?.abort();
    const controller = new AbortController();
    searchRequestRef.current = controller;
    setIsSearchingBooks(true);
    setBookSearchMessage("");
    try {
      const page = await searchBooksByTitle(title, controller.signal);
      activeBookSearchRef.current = { query: page.query, nextPage: 2 };
      setBookSearchResults(page.results);
      setBookSearchTotal(page.total);
      setBookSearchMessage(
        page.results.length
          ? `${Math.min(page.total, page.results.length)}件を表示中（全${page.total}件）。候補を選択してください。`
          : "該当する本が見つかりませんでした。",
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        setBookSearchResults([]);
        setBookSearchTotal(0);
        setBookSearchMessage(
          error instanceof TypeError
            ? "検索APIに接続できませんでした。通信環境を確認してください。"
            : error instanceof Error
              ? error.message
              : "検索に失敗しました。",
        );
      }
    } finally {
      if (searchRequestRef.current === controller) {
        searchRequestRef.current = null;
        setIsSearchingBooks(false);
      }
    }
  };

  const handleLoadMoreBooks = async () => {
    if (isLoadingMoreBooks || bookSearchResults.length >= bookSearchTotal) return;
    const controller = new AbortController();
    searchRequestRef.current?.abort();
    searchRequestRef.current = controller;
    setIsLoadingMoreBooks(true);
    try {
      const { query, nextPage } = activeBookSearchRef.current;
      const page = await loadMoreBooks(query, nextPage, controller.signal);
      activeBookSearchRef.current.nextPage += 1;
      setBookSearchResults((current) => {
        const existingIds = new Set(current.map((result) => result.id));
        return [...current, ...page.results.filter((result) => !existingIds.has(result.id))];
      });
      setBookSearchMessage(
        `${Math.min(bookSearchResults.length + page.results.length, bookSearchTotal)}件を表示中（全${bookSearchTotal}件）。候補を選択してください。`,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        setBookSearchMessage(
          error instanceof Error ? error.message : "追加の検索結果を取得できませんでした。",
        );
      }
    } finally {
      if (searchRequestRef.current === controller) searchRequestRef.current = null;
      setIsLoadingMoreBooks(false);
    }
  };

  const applyBookSearchResult = (result: BookSearchResult) => {
    onChange("title", result.title);
    onChange("author", result.author);
    onChange("publisher", result.publisher);
    setBookSearchResults([]);
    setBookSearchMessage("書誌情報を入力しました。");
  };

  useEffect(() => {
    if (!isNoteExpanded) return;

    const dialog = noteRef.current?.closest<HTMLElement>(
      ".book-form-field--note-expanded",
    );
    if (!dialog) return;

    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), textarea:not(:disabled)',
      );
      const first = focusable.item(0);
      const last = focusable.item(focusable.length - 1);
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleTab);
    return () => document.removeEventListener("keydown", handleTab);
  }, [isNoteExpanded]);

  const resizeNote = () => {
    const note = noteRef.current;
    if (!note) return;

    if (note.closest(".book-form-field--note-expanded")) {
      note.style.height = "";
      note.style.overflowY = "auto";
      return;
    }

    note.style.height = "auto";
    const maxHeight = Number.parseFloat(window.getComputedStyle(note).maxHeight);
    const nextHeight = Number.isFinite(maxHeight)
      ? Math.min(note.scrollHeight, maxHeight)
      : note.scrollHeight;
    note.style.height = `${nextHeight}px`;
    note.style.overflowY = note.scrollHeight > nextHeight ? "auto" : "hidden";
  };

  const closeNoteEditor = async () => {
    const saved = await onNoteEditComplete?.();
    if (saved === false) {
      noteRef.current?.focus();
      return;
    }

    noteRef.current?.blur();
    if (noteRef.current) noteRef.current.style.height = "";
    setIsNoteExpanded(false);
  };

  return (
    <div className="book-form-fields">
      {isNoteExpanded && (
        <button
          className="book-form-note-backdrop"
          type="button"
          aria-label="メモ編集を閉じる"
          onClick={() => void closeNoteEditor()}
        />
      )}
      <div className="book-form-field">
        <label htmlFor={`${idPrefix}-title`}>{bookFieldLabels.title}</label>
        {enableBookSearch ? (
          <div className="book-title-search">
            <div className="book-title-search__controls">
              <input
                id={`${idPrefix}-title`}
                type="text"
                value={formState.title}
                required
                onChange={(event) => onChange("title", event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  bookSearchButtonRef.current?.focus();
                }}
              />
              <button
                ref={bookSearchButtonRef}
                type="button"
                className="secondary-button"
                disabled={isSearchingBooks}
                onClick={() => void handleBookSearch()}
              >
                {isSearchingBooks ? "検索中…" : "書名で検索"}
              </button>
            </div>
            {bookSearchMessage && (
              <p className="book-title-search__message" role="status">
                {bookSearchMessage}
              </p>
            )}
            {bookSearchResults.length > 0 && (
              <>
                <ul className="book-title-search__results" aria-label="書籍検索結果">
                  {bookSearchResults.map((result) => (
                    <li key={result.id}>
                      <button type="button" onClick={() => applyBookSearchResult(result)}>
                        <strong>{result.title}</strong>
                        <span>
                          {[result.author, result.publisher].filter(Boolean).join(" · ")}
                        </span>
                      </button>
                    </li>
                  ))}
                  {bookSearchResults.length < bookSearchTotal && (
                    <li className="book-title-search__load-more-item">
                      <button
                        type="button"
                        className="book-title-search__load-more"
                        disabled={isLoadingMoreBooks}
                        onClick={() => void handleLoadMoreBooks()}
                      >
                        {isLoadingMoreBooks ? "読み込み中…" : "もっと読み込む"}
                      </button>
                    </li>
                  )}
                </ul>
              </>
            )}
          </div>
        ) : (
          <input
            id={`${idPrefix}-title`}
            type="text"
            value={formState.title}
            required
            onChange={(event) => onChange("title", event.target.value)}
          />
        )}
      </div>
      <div className="book-form-field">
        <label htmlFor={`${idPrefix}-author`}>{bookFieldLabels.author}</label>
        <input
          id={`${idPrefix}-author`}
          type="text"
          value={formState.author}
          required
          onChange={(event) => onChange("author", event.target.value)}
        />
      </div>
      <div className="book-form-field">
        <label htmlFor={`${idPrefix}-publisher`}>
          {bookFieldLabels.publisher}
        </label>
        <input
          id={`${idPrefix}-publisher`}
          type="text"
          value={formState.publisher}
          onChange={(event) => onChange("publisher", event.target.value)}
        />
      </div>
      <div className="book-form-field">
        <span>{bookFieldLabels.status}</span>
        <StatusTabs
          value={formState.status}
          onChange={(value) => onChange("status", value)}
          label="ステータス"
        />
      </div>
      <div className="book-form-field">
        <span>{bookFieldLabels.evaluation}</span>
        <StarRating
          value={
            formState.evaluation ? Number(formState.evaluation) : undefined
          }
          onChange={(value) => onChange("evaluation", value?.toString() ?? "")}
        />
      </div>
      <div className="book-form-field">
        <label htmlFor={`${idPrefix}-finished-at`}>
          {bookFieldLabels.finishedAt}
        </label>
        <input
          id={`${idPrefix}-finished-at`}
          type="date"
          value={formState.finishedAt}
          onChange={(event) => onChange("finishedAt", event.target.value)}
        />
      </div>
      <div
        className={`book-form-field book-form-field--wide${
          isNoteExpanded ? " book-form-field--note-expanded" : ""
        }`}
        role={isNoteExpanded ? "dialog" : undefined}
        aria-modal={isNoteExpanded || undefined}
        aria-labelledby={isNoteExpanded ? `${idPrefix}-note-heading` : undefined}
        onKeyDown={
          isNoteExpanded
            ? (event) => {
                if (event.key === "Escape") void closeNoteEditor();
              }
            : undefined
        }
      >
        <label htmlFor={`${idPrefix}-note`}>{bookFieldLabels.note}</label>
        <div className="book-form-note__toolbar">
          <span
            id={`${idPrefix}-note-heading`}
            className="book-form-note__title"
          >
            メモ
          </span>
          <div className="book-form-note__actions">
            <button
              className="book-form-note__save secondary-button"
              type="button"
              aria-label="メモを保存して閉じる"
              onClick={() => void closeNoteEditor()}
            >
              <span aria-hidden="true">✓</span>
            </button>
          </div>
        </div>
        <textarea
          id={`${idPrefix}-note`}
          ref={noteRef}
          rows={1}
          value={formState.note}
          onFocus={() => {
            if (window.matchMedia("(max-width: 640px)").matches) {
              setIsNoteExpanded(true);
            }
            window.requestAnimationFrame(resizeNote);
          }}
          onChange={(event) => {
            onChange("note", event.target.value);
            window.requestAnimationFrame(resizeNote);
          }}
        />
        {autoSaveStatus === "error" && (
          <span className="book-form-note__status" role="alert">
            {autoSaveStatusLabels.error}
          </span>
        )}
      </div>
    </div>
  );
}

export default BookFormFields;
