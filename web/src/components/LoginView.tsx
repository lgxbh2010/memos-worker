import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';

interface LoginViewProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  onSuccess: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  title = 'Memos',
  subtitle = '私人知识画廊与端到端加密手账',
  badge,
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      <div className="ambient-backdrop" aria-hidden="true" />
      <form className="auth-card auth-card-v13" onSubmit={handleSubmit}>
        <div className="auth-header">
          <div className="brand auth-brand">
            <span className="brand-mark" aria-hidden="true">
              M
            </span>
            <span>{title}</span>
            {badge && <span className="auth-brand-badge">{badge}</span>}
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
            placeholder="输入管理员账号"
          />
        </div>

        <div className="field" style={{ marginBottom: 22 }}>
          <label htmlFor="auth-password">访问密码</label>
          <div className="auth-pwd-wrap">
            <input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="input auth-pwd-input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入访问密码"
            />
            <button
              type="button"
              className="icon-btn auth-pwd-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
              title={showPassword ? '隐藏密码' : '显示密码'}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit-btn"
          disabled={loading}
        >
          <Lock size={14} />
          <span>{loading ? '正在验证身份…' : '解锁进入书房'}</span>
        </button>

        <div className="auth-security-foot">
          <ShieldCheck size={14} />
          <span>支持 AES-256-GCM 本地加密与防爆破保护</span>
        </div>
      </form>
    </div>
  );
};
