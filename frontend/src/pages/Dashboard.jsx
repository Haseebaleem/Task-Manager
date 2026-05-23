import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { boardApi } from '../api/board.api';
import { useAuthStore } from '../stores/auth.store';
import Navbar from '../components/Layout/Navbar';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import Modal from '../components/UI/Modal';

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;
    boardApi
      .list()
      .then((data) => {
        if (alive) setBoards(data);
      })
      .catch(() => toast.error('Could not load boards'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const board = await boardApi.create({ name: name.trim() });
      setBoards((b) => [board, ...b]);
      setCreateOpen(false);
      setName('');
      toast.success(`Board "${board.name}" created`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not create board');
    } finally {
      setCreating(false);
    }
  };

  const onDelete = async (board) => {
    if (!window.confirm(`Delete board "${board.name}"? This cannot be undone.`)) return;
    try {
      await boardApi.delete(board.id);
      setBoards((b) => b.filter((x) => x.id !== board.id));
      toast.success('Board deleted');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete board');
    }
  };

  return (
    <div className="min-h-full">
      <Navbar />
      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Your boards</h1>
            <p className="text-sm text-gray-600 mt-1">
              {user ? `Signed in as ${user.name}` : 'Loading…'}
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>+ Create new board</Button>
        </div>

        {loading ? (
          <div className="text-center text-gray-500 py-16">Loading boards…</div>
        ) : boards.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg border border-dashed border-gray-300">
            <p className="text-gray-600 mb-4">You don&apos;t have any boards yet.</p>
            <Button onClick={() => setCreateOpen(true)}>Create your first board</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map((board) => (
              <div
                key={board.id}
                className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow group relative"
              >
                <Link to={`/board/${board.id}`} className="block">
                  <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors">
                    {board.name}
                  </h3>
                  <p className="text-xs text-gray-500 mt-2">
                    {board._count?.cards ?? 0} card{board._count?.cards === 1 ? '' : 's'} · created{' '}
                    {formatDate(board.createdAt)}
                  </p>
                </Link>
                <button
                  onClick={() => onDelete(board)}
                  className="absolute top-3 right-3 text-gray-300 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity text-sm"
                  aria-label="Delete board"
                  title="Delete board"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}

        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Create new board"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button onClick={onCreate} disabled={creating || !name.trim()}>
                {creating ? 'Creating…' : 'Create board'}
              </Button>
            </>
          }
        >
          <form onSubmit={onCreate}>
            <Input
              label="Board name"
              name="name"
              placeholder="e.g. Q1 Product Roadmap"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              maxLength={100}
              required
            />
            <p className="text-xs text-gray-500 mt-3">
              Three columns (To Do, In Progress, Done) will be created automatically.
            </p>
          </form>
        </Modal>
      </main>
    </div>
  );
}
