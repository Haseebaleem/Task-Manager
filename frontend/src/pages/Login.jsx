import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/auth.store';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import ServerWakeNotice from '../components/ServerWakeNotice';

const DEMO_ACCOUNTS = [
  { label: 'Alice', email: 'alice@demo.local', password: 'Demo12345' },
  { label: 'Bob', email: 'bob@demo.local', password: 'Demo12345' },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { user, token } = await authApi.login(form);
      setAuth({ user, token });
      toast.success(`Welcome back, ${user.name}`);
      const dest = location.state?.from?.pathname || '/dashboard';
      navigate(dest, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Login failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-full flex items-center justify-center px-4 py-12 bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex w-12 h-12 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 items-center justify-center text-white font-bold text-lg mb-3">
            R
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-600 mt-1">Log in to your boards</p>
        </div>
        <ServerWakeNotice />
        <form
          onSubmit={onSubmit}
          className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4"
        >
          <div className="rounded-md bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-900">
            <p className="font-medium">Try the live demo</p>
            <p className="mt-0.5 text-indigo-800/80">
              Log in as Alice in one window and Bob in another (or a private window), open the
              shared demo board in both, and move a card.
            </p>
            <div className="mt-2 flex gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => setForm({ email: a.email, password: a.password })}
                  className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  Fill {a.label}
                </button>
              ))}
            </div>
          </div>
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={onChange}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={onChange}
          />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Logging in…' : 'Log in'}
          </Button>
          <p className="text-sm text-center text-gray-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-indigo-600 hover:text-indigo-700 font-medium">
              Register
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
