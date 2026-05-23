import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import Button from '../UI/Button';

export default function Navbar() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <nav className="bg-white border-b border-gray-200 px-6 h-14 flex items-center justify-between sticky top-0 z-30">
      <Link to="/dashboard" className="flex items-center gap-2 group">
        <div className="w-8 h-8 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
          R
        </div>
        <span className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors">
          Realtime Task Manager
        </span>
      </Link>
      {user && (
        <div className="flex items-center gap-3">
          <div className="text-sm text-gray-600 hidden sm:block">
            <span className="font-medium text-gray-900">{user.name}</span>
            <span className="text-gray-400 mx-1.5">·</span>
            <span>{user.email}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            Log out
          </Button>
        </div>
      )}
    </nav>
  );
}
