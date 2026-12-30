import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Cloud, GitMerge, Smartphone } from 'lucide-react';

export type SyncConflictChoice = 'merge' | 'cloud' | 'local';

export interface SyncConflictModalProps {
  isOpen: boolean;
  localDaysCount: number;
  cloudDaysCount: number;
  cloudUpdatedAt: number;
  busy?: boolean;
  onResolve: (choice: SyncConflictChoice) => void;
}

function fmtDateTime(ts: number): string {
  if (!ts) return 'ไม่ระบุเวลา';
  try {
    return new Date(ts).toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SyncConflictModal: React.FC<SyncConflictModalProps> = ({
  isOpen,
  localDaysCount,
  cloudDaysCount,
  cloudUpdatedAt,
  busy = false,
  onResolve,
}) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="sync-conflict-backdrop"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="พบข้อมูลทั้งในเครื่องและบนคลาวด์"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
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
          >
            <div className="modal-head">
              <div>
                <h3 className="auth-modal-title">
                  <GitMerge size={18} className="accent-icon" />
                  <span>พบข้อมูลทั้งในเครื่องนี้และบนคลาวด์</span>
                </h3>
                <p className="modal-sub">
                  เลือกรูปแบบการซิงค์ที่ต้องการ (ระบบสำรองข้อมูลเดิมก่อนดำเนินการให้เสมอ)
                </p>
              </div>
            </div>

            <div className="modal-body auth-modal-body">
              <div className="sync-compare-grid">
                <div className="sync-compare-card">
                  <span className="sync-compare-head">
                    <Smartphone size={14} />
                    <span>ในเครื่องนี้</span>
                  </span>
                  <strong>{localDaysCount} วัน</strong>
                  <span className="card-sub">ข้อมูลที่บันทึกไว้ในเครื่องปัจจุบัน</span>
                </div>
                <div className="sync-compare-card">
                  <span className="sync-compare-head">
                    <Cloud size={14} />
                    <span>บนคลาวด์</span>
                  </span>
                  <strong>{cloudDaysCount} วัน</strong>
                  <span className="card-sub">อัปเดต {fmtDateTime(cloudUpdatedAt)}</span>
                </div>
              </div>

              <div className="sync-choice-stack">
                <button
                  type="button"
                  className="btn btn-primary sync-choice-btn"
                  disabled={busy}
                  onClick={() => onResolve('merge')}
                >
                  <GitMerge size={15} />
                  <span>รวมข้อมูลทั้ง 2 ฝั่งเข้าด้วยกัน (แนะนำ)</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sync-choice-btn"
                  disabled={busy}
                  onClick={() => onResolve('cloud')}
                >
                  <Cloud size={15} />
                  <span>ใช้ข้อมูลจากคลาวด์มาแทนที่เครื่องนี้</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sync-choice-btn"
                  disabled={busy}
                  onClick={() => onResolve('local')}
                >
                  <Smartphone size={15} />
                  <span>ใช้ข้อมูลจากเครื่องนี้ขึ้นไปแทนที่คลาวด์</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
