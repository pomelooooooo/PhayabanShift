import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess?: (message: string) => void;
}

type AuthTab = 'login' | 'signup' | 'reset';

function mapAuthError(msg: string): string {
  const lower = (msg || '').toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
  }
  if (lower.includes('user already registered')) {
    return 'อีเมลนี้สมัครสมาชิกไว้แล้ว กรุณาเข้าสู่ระบบแทน';
  }
  if (lower.includes('password should be at least')) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  }
  if (lower.includes('email not confirmed')) {
    return 'กรุณายืนยันอีเมลจากกล่องจดหมายก่อนเข้าสู่ระบบ';
  }
  if (lower.includes('rate limit')) {
    return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่';
  }
  if (lower.includes('invalid email')) {
    return 'รูปแบบอีเมลไม่ถูกต้อง';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'ยังไม่ได้เปิดใช้งาน Google Login ใน Supabase Dashboard (Authentication → Providers → Google)';
  }
  return msg || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const dragControls = useDragControls();

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setInfoMsg('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleGoogleLogin = async () => {
    if (!supabase) {
      setErrorMsg('ยังไม่ได้เชื่อมต่อระบบคลาวด์ในสภาพแวดล้อมนี้');
      return;
    }
    setErrorMsg('');
    setInfoMsg('');
    setGoogleBusy(true);
    try {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}`
          : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setErrorMsg(mapAuthError(error.message));
        setGoogleBusy(false);
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อ Google Sign-In ได้ กรุณาลองใหม่');
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg('ยังไม่ได้เชื่อมต่อระบบคลาวด์ในสภาพแวดล้อมนี้');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('กรุณากรอกอีเมล');
      return;
    }

    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);

    try {
      if (tab === 'reset') {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });
        if (error) {
          setErrorMsg(mapAuthError(error.message));
        } else {
          setInfoMsg('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลของคุณแล้ว กรุณาเช็กกล่องจดหมาย');
        }
        return;
      }

      if (password.length < 6) {
        setErrorMsg('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
        return;
      }

      if (tab === 'signup') {
        if (password !== confirmPw) {
          setErrorMsg('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (error) {
          setErrorMsg(mapAuthError(error.message));
          return;
        }
        if (data.session) {
          onAuthSuccess?.('สมัครสมาชิกและเชื่อมต่อคลาวด์สำเร็จ');
          onClose();
        } else {
          setInfoMsg(
            'สมัครสมาชิกสำเร็จ! กรุณากดยืนยันลิงก์ในอีเมลของคุณ แล้วกลับมาเข้าสู่ระบบเพื่อซิงค์ข้อมูลครับ'
          );
        }
        return;
      }

      // Login
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        setErrorMsg(mapAuthError(error.message));
        return;
      }
      onAuthSuccess?.('เข้าสู่ระบบสำเร็จ กำลังซิงค์ข้อมูล...');
      onClose();
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต');
    } finally {
      setBusy(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="auth-modal-backdrop"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="เข้าสู่ระบบและซิงค์คลาวด์"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-sheet glass-modal auth-modal"
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={
              isMobile
                ? { y: 0, transition: { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 } }
                : { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 440, damping: 34, mass: 0.8 } }
            }
            exit={
              isMobile
                ? { y: '100%', transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] } }
                : { opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.16, ease: [0.32, 0.72, 0, 1] } }
            }
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 90 || info.velocity.y > 420)) {
                onClose();
              }
            }}
          >
            <div
              className="modal-sheet-handle-area"
              onPointerDown={(e) => {
                if (isMobile) dragControls.start(e);
              }}
            >
              <div className="modal-grab-handle" aria-hidden="true" />
            </div>

            <div className="modal-head">
              <div
                className="modal-head-drag-zone"
                onPointerDown={(e) => {
                  if (isMobile) dragControls.start(e);
                }}
              >
                <h3 className="auth-modal-title">
                  <Cloud size={18} className="accent-icon" />
                  <span>
                    {tab === 'login'
                      ? 'เข้าสู่ระบบ Cloud Sync'
                      : tab === 'signup'
                        ? 'สมัครบัญชี Cloud Sync'
                        : 'ตั้งรหัสผ่านใหม่'}
                  </span>
                </h3>
                <p className="modal-sub">
                  ซิงค์ตารางเวรข้ามเครื่อง ข้อมูลไม่หายแม้เปลี่ยนมือถือ
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body auth-modal-body">
              {tab !== 'reset' && (
                <>
                  <button
                    type="button"
                    className="auth-google-btn"
                    disabled={busy || googleBusy}
                    onClick={handleGoogleLogin}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>
                      {googleBusy ? 'กำลังเชื่อมต่อไปที่ Google...' : 'ดำเนินการต่อด้วย Google'}
                    </span>
                  </button>

                  <div className="auth-divider" aria-hidden="true">
                    <span>หรือใช้อีเมล</span>
                  </div>

                  <div className="bg-fit-segmented auth-tab-segmented" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    className={`bg-pos-btn${tab === 'login' ? ' active' : ''}`}
                    onClick={() => {
                      setTab('login');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                  >
                    {tab === 'login' && <span className="bg-pos-pill" aria-hidden="true" />}
                    <span>เข้าสู่ระบบ</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    className={`bg-pos-btn${tab === 'signup' ? ' active' : ''}`}
                    onClick={() => {
                      setTab('signup');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                  >
                    {tab === 'signup' && <span className="bg-pos-pill" aria-hidden="true" />}
                    <span>สมัครสมาชิก</span>
                  </button>
                </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="auth-form">
                <div className="field">
                  <label htmlFor="authEmailInput">อีเมล</label>
                  <div className="input-group">
                    <span className="input-adorn" aria-hidden="true">
                      <Mail size={15} />
                    </span>
                    <input
                      id="authEmailInput"
                      type="email"
                      autoComplete="email"
                      required
                      className="input-group-control"
                      placeholder="nurse@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                {tab !== 'reset' && (
                  <div className="field">
                    <label htmlFor="authPasswordInput">รหัสผ่าน</label>
                    <div className="input-group">
                      <span className="input-adorn" aria-hidden="true">
                        <Lock size={15} />
                      </span>
                      <input
                        id="authPasswordInput"
                        type={showPw ? 'text' : 'password'}
                        autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                        required
                        minLength={6}
                        className="input-group-control"
                        placeholder="อย่างน้อย 6 ตัวอักษร"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      >
                        {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'signup' && (
                  <div className="field">
                    <label htmlFor="authConfirmPwInput">ยืนยันรหัสผ่าน</label>
                    <div className="input-group">
                      <span className="input-adorn" aria-hidden="true">
                        <KeyRound size={15} />
                      </span>
                      <input
                        id="authConfirmPwInput"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        className="input-group-control"
                        placeholder="กรอกรหัสผ่านอีกครั้ง"
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {errorMsg && <div className="auth-alert err">{errorMsg}</div>}
                {infoMsg && <div className="auth-alert ok">{infoMsg}</div>}

                <button
                  type="submit"
                  className="btn btn-primary auth-submit-btn"
                  disabled={busy}
                >
                  {busy
                    ? 'กำลังดำเนินการ...'
                    : tab === 'login'
                      ? 'เข้าสู่ระบบและซิงค์ข้อมูล'
                      : tab === 'signup'
                        ? 'สมัครสมาชิกและซิงค์เครื่องนี้'
                        : 'ส่งลิงก์รีเซ็ตรหัสผ่าน'}
                </button>

                <div className="auth-sub-links">
                  {tab === 'login' ? (
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => {
                        setTab('reset');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                    >
                      ลืมรหัสผ่าน?
                    </button>
                  ) : tab === 'reset' ? (
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => {
                        setTab('login');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                    >
                      กลับไปหน้าเข้าสู่ระบบ
                    </button>
                  ) : null}
                </div>
              </form>

              <div className="auth-safe-note">
                <ShieldCheck size={15} />
                <span>
                  ข้อมูลตารางเวรและเรทค่าเวรในเครื่องนี้จะ<strong>ไม่หาย</strong> ระบบจะซิงค์ขึ้นบัญชีของคุณให้อัตโนมัติ
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
