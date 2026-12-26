import { useRef, useState, type FormEvent } from "react";
import BookFormFields from "./BookFormFields";
import type { AutoSaveStatus } from "./BookFormFields";
import {
  createBookInputSchema,
  type BookFormState,
  type CreateBookInput,
} from "../types/book";

type AddBookFormProps = {
  onAddBook: (input: CreateBookInput) => Promise<boolean>;
  initialValue?: BookFormState;
  submitLabel?: string;
  isEditing?: boolean;
  onAutoSaveForm?: (formState: BookFormState) => Promise<boolean>;
  onExitAfterSave?: () => void;
  onCancel?: () => void;
};

const initialFormState: BookFormState = {
  title: "",
  author: "",
  publisher: "",
  status: "unread",
  evaluation: "",
  finishedAt: "",
  note: "",
};

function AddBookForm({
  onAddBook,
  initialValue = initialFormState,
  submitLabel = "本を追加",
  isEditing = false,
  onAutoSaveForm,
  onExitAfterSave,
  onCancel,
}: AddBookFormProps) {
  const [formState, setFormState] = useState<BookFormState>(initialValue);
  const [formError, setFormError] = useState("");
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("idle");
  const [isSaving, setIsSaving] = useState(false);
  const autoSaveInFlightRef = useRef<Promise<boolean> | null>(null);
  const isSavingRef = useRef(false);
  const lastSavedFormRef = useRef(JSON.stringify(initialValue));
  const isMobileEdit =
    isEditing &&
    onAutoSaveForm !== undefined &&
    window.matchMedia("(max-width: 640px)").matches;

  const autoSaveErrorMessage =
    "保存できませんでした。入力内容を確認して、もう一度お試しください。";

  const saveForm = async (formSnapshot: BookFormState): Promise<boolean> => {
    if (!onAutoSaveForm) return true;
    const snapshotKey = JSON.stringify(formSnapshot);
    if (snapshotKey === lastSavedFormRef.current) {
      setAutoSaveStatus("idle");
      setFormError("");
      return true;
    }
    if (isSavingRef.current && autoSaveInFlightRef.current) {
      const previousSucceeded = await autoSaveInFlightRef.current;
      if (!previousSucceeded) return false;
      if (snapshotKey === lastSavedFormRef.current) return true;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    const saveRequest = (async () => {
      let succeeded: boolean;
      try {
        succeeded = await onAutoSaveForm(formSnapshot);
      } catch {
        succeeded = false;
      }

      if (succeeded) {
        lastSavedFormRef.current = snapshotKey;
        setAutoSaveStatus("idle");
        setFormError("");
      } else {
        setAutoSaveStatus("error");
        setFormError(autoSaveErrorMessage);
      }
      return succeeded;
    })();
    autoSaveInFlightRef.current = saveRequest;
    try {
      return await saveRequest;
    } finally {
      if (autoSaveInFlightRef.current === saveRequest) {
        autoSaveInFlightRef.current = null;
      }
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const finishNoteEditing = async () => {
    if (
      !isMobileEdit
    ) {
      return true;
    }
    return saveForm(formState);
  };

  const updateField = <K extends keyof BookFormState>(
    field: K,
    value: BookFormState[K],
  ) => {
    const nextFormState = { ...formState, [field]: value } as BookFormState;
    setFormState(nextFormState);
    setFormError("");
    if (isMobileEdit) setAutoSaveStatus("idle");
  };

  const handleMobileBack = async () => {
    if (!isMobileEdit || !onExitAfterSave || isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const succeeded = await saveForm(formState);
      if (succeeded) onExitAfterSave();
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (autoSaveInFlightRef.current) {
      await autoSaveInFlightRef.current;
    }
    await finishNoteEditing();

    const parsedInput = createBookInputSchema.safeParse({
      title: formState.title,
      author: formState.author,
      publisher: formState.publisher.trim() || undefined,
      status: formState.status,
      evaluation: formState.evaluation
        ? Number(formState.evaluation)
        : undefined,
      finishedAt: formState.finishedAt || undefined,
      note: formState.note.trim() || undefined,
    });
    if (!parsedInput.success) {
      setFormError(
        parsedInput.error.issues.map((issue) => issue.message).join(" "),
      );
      return;
    }

    const succeeded = await onAddBook(parsedInput.data);
    if (succeeded) {
      setFormState(initialValue);
      setFormError("");
    }
  };

  return (
    <section
      className={`add-book-form-container${
        isEditing ? " add-book-form-container--editing" : ""
      }`}
      aria-label={isEditing ? "本の編集" : "本の追加"}
    >
      {isEditing && (
        <header className="book-form-edit-heading">
          <p className="eyebrow">EDIT BOOK</p>
          <h1>本を編集</h1>
          <div className="book-form-edit-actions">
            <button
              type="submit"
              form="book-form"
              className="book-form__submit"
            >
              {submitLabel}
            </button>
            {onCancel && (
              <button
                type="button"
                className="secondary-button"
                onClick={onCancel}
              >
                キャンセル
              </button>
            )}
          </div>
        </header>
      )}
      {isMobileEdit && (
        <button
          className="book-form-mobile-back secondary-button"
          type="button"
          aria-label="一覧へ戻る"
          disabled={isSaving}
          onClick={() => void handleMobileBack()}
        >
          <span aria-hidden="true">‹</span>
        </button>
      )}
      {isEditing && autoSaveStatus === "error" && (
        <p className="inline-error" role="alert">
          {autoSaveErrorMessage}
        </p>
      )}
      <form id="book-form" className="book-form" onSubmit={handleSubmit}>
        <BookFormFields
          formState={formState}
          onChange={updateField}
          idPrefix="book"
          autoSaveStatus={autoSaveStatus}
          onNoteEditComplete={finishNoteEditing}
        />
      </form>
      {formError && (
        <p className="inline-error" role="alert">
          {formError}
        </p>
      )}
      {!isEditing && (
        <button type="submit" form="book-form" className="book-form__submit">
          {submitLabel}
        </button>
      )}
    </section>
  );
}

export default AddBookForm;
