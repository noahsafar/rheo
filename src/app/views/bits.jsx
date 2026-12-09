import { CATEGORY } from '../record.js';

export function Score({ value, size = 56 }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const tone = value >= 80 ? 'var(--green)' : value >= 50 ? 'var(--stain)' : 'var(--amber-mark)';
  return (
    <svg className="score" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Readiness ${value} out of 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth="6" fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={tone} strokeWidth="6" fill="none" strokeDasharray={`${(c * value) / 100} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize={size / 3.6} fontWeight="600" fill="var(--ink)">
        {value}
      </text>
    </svg>
  );
}

export function CategorySelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="What this record shows">
      {Object.entries(CATEGORY).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

export function MemberSelect({ members, value, onChange, empty = 'Who made it?' }) {
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} aria-label="Who made it">
      <option value="">{empty}</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
          {m.status === 'left' ? ' (left)' : ''}
        </option>
      ))}
    </select>
  );
}

export const sizeLabel = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b > 1e3 ? `${Math.round(b / 1e3)} KB` : `${b} B`);
