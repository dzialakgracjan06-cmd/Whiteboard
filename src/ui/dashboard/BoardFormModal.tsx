import type { CSSProperties, FormEvent } from 'react';
import type { BoardTheme, PaperPattern } from '../../types';
import { PAPER_LABELS } from './types';

type BoardModalProps = {
  mode: 'create' | 'edit';
  title: string;
  studentName: string;
  theme: BoardTheme;
  paper: PaperPattern;
  saving: boolean;
  onChangeTitle: (v: string) => void;
  onChangeStudentName: (v: string) => void;
  onChangeTheme: (v: BoardTheme) => void;
  onChangePaper: (v: PaperPattern) => void;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
};

const fieldLabelStyle: CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#475569',
  marginBottom: 6,
};

const inputStyle: CSSProperties = {
  width: '100%',
  height: 44,
  padding: '0 14px',
  borderRadius: 12,
  border: '1px solid #cbd5e1',
  background: '#ffffff',
  color: '#0f172a',
  fontSize: 16,
  outline: 'none',
  boxSizing: 'border-box',
  userSelect: 'text',
  WebkitUserSelect: 'text',
  touchAction: 'manipulation',
};

export function BoardModal({
  mode,
  title,
  studentName,
  theme,
  paper,
  saving,
  onChangeTitle,
  onChangeStudentName,
  onChangeTheme,
  onChangePaper,
  onSubmit,
  onClose,
}: BoardModalProps) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(15, 23, 42, 0.35)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '8vh 16px 20px',
        overflowY: 'auto',
      }}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          background: '#ffffff',
          borderRadius: 22,
          padding: 22,
          boxShadow: '0 20px 48px rgba(15, 23, 42, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            {mode === 'create' ? 'Nowa tablica' : 'Ustawienia tablicy'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: 'none',
              background: '#f1f5f9',
              color: '#475569',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div>
          <label style={fieldLabelStyle}>Nazwa / temat lekcji</label>
          <input
            type="text"
            autoFocus
            placeholder="np. Funkcja kwadratowa"
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div>
          <label style={fieldLabelStyle}>Uczeń (opcjonalnie)</label>
          <input
            type="text"
            placeholder="np. Kasia"
            value={studentName}
            onChange={(e) => onChangeStudentName(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div>
          <label style={fieldLabelStyle}>Motyw kartki</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {(
              [
                { id: 'light', label: 'Jasny', bg: '#ffffff', fg: '#0f172a' },
                { id: 'dark', label: 'Ciemny', bg: '#14171f', fg: '#f8fafc' },
              ] as const
            ).map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeTheme(opt.id)}
                  style={{
                    height: 42,
                    borderRadius: 12,
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: opt.bg,
                    color: opt.fg,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label style={fieldLabelStyle}>Rodzaj papieru</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {PAPER_LABELS.map((p) => {
              const active = paper === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangePaper(p.id)}
                  style={{
                    height: 40,
                    borderRadius: 11,
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#ffffff',
                    color: active ? '#1d4ed8' : '#334155',
                    fontSize: 13,
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{
            marginTop: 4,
            height: 44,
            borderRadius: 12,
            border: 'none',
            background: '#0f172a',
            color: '#ffffff',
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {saving ? 'Zapisywanie...' : mode === 'create' ? 'Utwórz i otwórz' : 'Zapisz zmiany'}
        </button>
      </form>
    </div>
  );
}