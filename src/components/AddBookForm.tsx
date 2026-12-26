import { useEffect, useRef, useState, type FormEvent } from "react";
import BookFormFields from "./BookFormFields";
import type { NoteSaveStatus } from "./BookFormFields";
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
  onAutoSaveNote?: (note: string) => Promise<boolean>;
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
  onAutoSaveNote,
}: AddBookFormProps) {
  const [formState, setFormState] = useState<BookFormState>(initialValue);
  const [formError, setFormError] = useState("");
  const [noteSaveStatus, setNoteSaveStatus] = useState<NoteSaveStatus>("idle");
  const noteSaveTimerRef = useRef<number | null>(null);
  const noteSaveInFlightRef = useRef<Promise<boolean> | null>(null);
  const lastSavedNoteRef = useRef(initialValue.note);

  useEffect(
    () => () => {
      if (noteSaveTimerRef.current !== null) {
        window.clearTimeout(noteSaveTimerRef.current);
      }
    },
    [],
  );

  const saveNote = async (note: string): Promise<boolean> => {
    if (!onAutoSaveNote) return true;

    const saveCurrentNote = async () => {
      if (note === lastSavedNoteRef.current) return true;

      setNoteSaveStatus("saving");
      let succeeded = false;
      try {
        succeeded = await onAutoSaveNote(note);
      } catch {
        succeeded = false;
      }

      if (succeeded) {
        lastSavedNoteRef.current = note;
        setNoteSaveStatus("saved");
      } else {
        setNoteSaveStatus("error");
      }
      return succeeded;
    };

    const previousSave = noteSaveInFlightRef.current;
    const saveRequest = (previousSave ?? Promise.resolve(true)).then(
      saveCurrentNote,
      saveCurrentNote,
    );
    noteSaveInFlightRef.current = saveRequest;
    void saveRequest.then(
      () => {
        if (noteSaveInFlightRef.current === saveRequest) {
          noteSaveInFlightRef.current = null;
        }
      },
      () => {
        if (noteSaveInFlightRef.current === saveRequest) {
          noteSaveInFlightRef.current = null;
        }
      },
    );
    return saveRequest;
  };

  const scheduleNoteSave = (note: string) => {
    if (
      !isEditing ||
      !onAutoSaveNote ||
      !window.matchMedia("(max-width: 640px)").matches
    ) {
      return;
    }

    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
    }
    setNoteSaveStatus(
      note === lastSavedNoteRef.current && !noteSaveInFlightRef.current
        ? "saved"
        : "waiting",
    );
    noteSaveTimerRef.current = window.setTimeout(() => {
      noteSaveTimerRef.current = null;
      void saveNote(note);
    }, 1000);
  };

  const finishNoteEditing = async () => {
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = null;
    }

    if (
      !isEditing ||
      !onAutoSaveNote ||
      !window.matchMedia("(max-width: 640px)").matches
    ) {
      return true;
    }
    return saveNote(formState.note);
  };

  const updateField = <K extends keyof BookFormState>(
    field: K,
    value: BookFormState[K],
  ) => {
    setFormState((current) => ({ ...current, [field]: value }));
    setFormError("");
    if (field === "note" && typeof value === "string") {
      scheduleNoteSave(value);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = null;
    }
    if (noteSaveInFlightRef.current) {
      await noteSaveInFlightRef.current;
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
      <form id="book-form" className="book-form" onSubmit={handleSubmit}>
        <BookFormFields
          formState={formState}
          onChange={updateField}
          idPrefix="book"
          noteSaveStatus={noteSaveStatus}
          onNoteEditComplete={finishNoteEditing}
        />
      </form>
      {formError && (
        <p className="inline-error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" form="book-form" className="book-form__submit">
        {submitLabel}
      </button>
    </section>
  );
}

export default AddBookForm;
