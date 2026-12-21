import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Shield, KeyRound, User, Lock, Mail, Briefcase, CheckCircle2, QrCode } from 'lucide-react';

export const LoginModal: React.FC = () => {
  const { login, register, verify2fa } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<'credentials' | '2fa_verify' | '2fa_setup'>('credentials');

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [role, setRole] = useState('Сотрудник');

  // 2FA state
  const [tempToken, setTempToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [secretKey, setSecretKey] = useState('');

  // UI state
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await login({ email, password });
        if (res.require2faVerify) {
          setTempToken(res.tempToken);
          setStep('2fa_verify');
        } else if (res.require2faSetup) {
          setTempToken(res.tempToken);
          setQrCodeUrl(res.qrCodeUrl);
          setSecretKey(res.secret);
          setStep('2fa_setup');
        }
      } else {
        const res = await register({
          email,
          password,
          fullName,
          position: position || 'Сотрудник ООО «Агроноут»',
          role,
        });
        if (res.require2faSetup) {
          setTempToken(res.tempToken);
          setQrCodeUrl(res.qrCodeUrl);
          setSecretKey(res.secret);
          setStep('2fa_setup');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Ошибка аутентификации');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await verify2fa(tempToken, totpCode);
    } catch (err: any) {
      setError(err.message || 'Неверный код TOTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 transition-all">
        {/* Header with Agronout Branding */}
        <div className="bg-gradient-to-r from-emerald-600 via-green-600 to-teal-700 px-6 py-6 text-white text-center relative">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm shadow-inner ring-1 ring-white/30">
            <Shield className="h-8 w-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">ООО «Агроноут»</h2>
          <p className="text-xs font-medium text-emerald-100 uppercase tracking-widest mt-1">
            Защищенный корпоративный мессенджер On-Premise
          </p>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/50 p-3 text-sm text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900">
              {error}
            </div>
          )}

          {/* STEP 1: Login / Register Form */}
          {step === 'credentials' && (
            <div>
              {/* Tab selector */}
              <div className="mb-5 flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Вход сотрудника
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Регистрация
                </button>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        ФИО сотрудника *
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Иванов Алексей Сергеевич"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Должность
                        </label>
                        <div className="relative">
                          <Briefcase className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            value={position}
                            onChange={(e) => setPosition(e.target.value)}
                            placeholder="Агроном-почвовед"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Роль
                        </label>
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                        >
                          <option value="Сотрудник">Сотрудник</option>
                          <option value="Руководитель">Руководитель</option>
                          <option value="Администратор">Администратор</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Корпоративный Email *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="employee@agronout.ru"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Пароль *
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 py-2.5 text-sm font-semibold text-white shadow-md hover:shadow-emerald-600/20 transition-all disabled:opacity-50"
                >
                  {loading
                    ? 'Проверка данных...'
                    : mode === 'login'
                    ? 'Войти в систему'
                    : 'Зарегистрироваться и настроить 2FA'}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2: TOTP Verification (2FA) */}
          {step === '2fa_verify' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-3 border border-emerald-200 dark:border-emerald-800 text-center">
                <KeyRound className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400 mb-1" />
                <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Двухфакторная аутентификация (2FA)
                </h3>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                  Откройте приложение <strong>Яндекс Ключ</strong> и введите 6-значный одноразовый код.
                </p>
              </div>

              <form onSubmit={handleVerify2fa} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 text-center">
                    6-значный код TOTP
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full text-center text-2xl tracking-[0.4em] font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || totpCode.length !== 6}
                  className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 py-2.5 text-sm font-semibold text-white shadow-md transition-all disabled:opacity-50"
                >
                  {loading ? 'Проверка...' : 'Подтвердить и войти'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setTotpCode('');
                    setError(null);
                  }}
                  className="w-full text-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  ← Назад к вводу пароля
                </button>
              </form>
            </div>
          )}

          {/* STEP 3: Setup TOTP (QR Code) */}
          {step === '2fa_setup' && (
            <div className="space-y-4">
              <div className="text-center">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                  <QrCode className="h-5 w-5 text-emerald-600" />
                  Настройка Яндекс Ключа / TOTP
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Отсканируйте этот QR-код в мобильном приложении <strong>Яндекс Ключ</strong>
                </p>
              </div>

              {qrCodeUrl && (
                <div className="flex flex-col items-center justify-center p-2 bg-white rounded-xl shadow-inner border border-slate-200 w-fit mx-auto">
                  <img src={qrCodeUrl} alt="TOTP QR Code" className="w-48 h-48 rounded-lg" />
                </div>
              )}

              {secretKey && (
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2 text-center">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Секретный ключ для ручного ввода:</p>
                  <code className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 select-all">
                    {secretKey}
                  </code>
                </div>
              )}

              <form onSubmit={handleVerify2fa} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 text-center">
                    Введите полученный 6-значный код:
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full text-center text-xl tracking-[0.3em] font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || totpCode.length !== 6}
                  className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 py-2.5 text-sm font-semibold text-white shadow-md transition-all disabled:opacity-50"
                >
                  {loading ? 'Активация...' : 'Активировать 2FA и завершить вход'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
