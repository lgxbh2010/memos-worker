import React, { useState } from 'react';
import { BookText, Lock } from 'lucide-react';
import { api } from '../lib/api';

interface LoginViewProps {
  title?: string;
  subtitle?: string;
  onSuccess: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  title = 'Memos 私人知识库',
  subtitle = '登录后即可速记、全文检索与管理附件',
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('请输入用户名和密码');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.login(username.trim(), password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查账号或密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-header">
          <div className="brand">
            <span className="brand-mark">
              <BookText size={14} strokeWidth={1.8} />
            </span>
            <span>{title}</span>
          </div>
          <p className="auth-subtitle">{subtitle}</p>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="field">
          <label htmlFor="auth-username">用户名</label>
          <input
            id="auth-username"
            name="username"
            type="text"
            className="input"
            autoComplete="username"
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="输入用户名"
          />
        </div>

        <div className="field">
          <label htmlFor="auth-password">密码</label>
          <input
            id="auth-password"
            name="password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="输入密码"
          />
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%', height: 38 }} disabled={loading}>
          <Lock size={14} />
          <span>{loading ? '正在验证...' : '登录'}</span>
        </button>
      </form>
    </div>
  );
};
