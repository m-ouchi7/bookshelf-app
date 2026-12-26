import { Link, useNavigate, useParams } from "react-router-dom";
import AddBookForm from "../components/AddBookForm";
import type {
  Book,
  BookFormState,
  CreateBookInput,
  UpdateBookInput,
} from "../types/book";

type EditBookPageProps = {
  getBookById: (id: string) => Book | undefined;
  updateBook: (
    id: string,
    input: UpdateBookInput,
    options?: { silent?: boolean },
  ) => Promise<boolean>;
};

function toFormState(book: Book): BookFormState {
  return {
    title: book.title,
    author: book.author,
    publisher: book.publisher ?? "",
    status: book.status,
    evaluation: book.evaluation?.toString() ?? "",
    finishedAt: book.finishedAt ?? "",
    note: book.note ?? "",
  };
}

function EditBookPage({ getBookById, updateBook }: EditBookPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const book = id ? getBookById(id) : undefined;

  if (!id || !book) {
    return (
      <main className="page-shell">
        <p className="empty-state">該当する本が見つかりません。</p>
        <Link className="secondary-button" to="/">
          ← 一覧へ戻る
        </Link>
      </main>
    );
  }

  const handleUpdateBook = async (input: CreateBookInput) => {
    const succeeded = await updateBook(id, input);
    if (!succeeded) return false;

    navigate("/");
    return true;
  };

  const handleAutoSaveForm = (formState: BookFormState) =>
    updateBook(
      id,
      {
        title: formState.title,
        author: formState.author,
        publisher: formState.publisher.trim() || null,
        status: formState.status,
        evaluation: formState.evaluation ? Number(formState.evaluation) : null,
        finishedAt: formState.finishedAt || null,
        note: formState.note,
      },
      { silent: true },
    );

  return (
    <main className="page-shell page-shell--edit-book">
      <header className="page-header page-header--edit-book">
        <p className="eyebrow">EDIT BOOK</p>
        <h1>本を編集</h1>
      </header>
      <AddBookForm
        initialValue={toFormState(book)}
        onAddBook={handleUpdateBook}
        submitLabel="保存する"
        isEditing
        onAutoSaveForm={handleAutoSaveForm}
        onExitAfterSave={() => navigate("/")}
        onCancel={() => navigate("/")}
      />
    </main>
  );
}

export default EditBookPage;
