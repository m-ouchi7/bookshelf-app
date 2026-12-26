import { useEffect, useRef, useState } from "react";
import StarRating from "./StarRating";
import StatusTabs from "./StatusTabs";
import { bookFieldLabels, type BookFormState } from "../types/book";

type BookFormFieldsProps = {
  formState: BookFormState;
  onChange: <K extends keyof BookFormState>(
    field: K,
    value: BookFormState[K]
  ) => void;
  idPrefix: string;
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
  autoSaveStatus = "idle",
  onNoteEditComplete,
}: BookFormFieldsProps) {
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [isNoteExpanded, setIsNoteExpanded] = useState(false);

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
        <input
          id={`${idPrefix}-title`}
          type="text"
          value={formState.title}
          required
          onChange={(event) => onChange("title", event.target.value)}
        />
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
