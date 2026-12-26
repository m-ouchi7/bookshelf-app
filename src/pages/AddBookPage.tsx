import { Link, useNavigate } from "react-router-dom";
import AddBookForm from "../components/AddBookForm";
import type { CreateBookInput } from "../types/book";

type AddBookPageProps = {
  addBook: (input: CreateBookInput) => Promise<boolean>;
};

function AddBookPage({ addBook }: AddBookPageProps) {
  const navigate = useNavigate();

  const handleAddBook = async (input: CreateBookInput) => {
    const succeeded = await addBook(input);
    if (!succeeded) return false;

    navigate("/");
    return true;
  };

  return (
    <main className="page-shell page-shell--add-book">
      <Link
        className="secondary-button add-book-page-back"
        to="/"
        aria-label="一覧へ戻る"
      >
        <span className="add-book-page-back__full">← 一覧へ戻る</span>
        <span className="add-book-page-back__compact" aria-hidden="true">
          ‹
        </span>
      </Link>
      <header className="page-header">
        <p className="eyebrow">NEW BOOK</p>
        <h1>本を追加</h1>
        <p>本の情報を入力して、本棚に登録します。</p>
      </header>
      <AddBookForm onAddBook={handleAddBook} />
    </main>
  );
}

export default AddBookPage;
