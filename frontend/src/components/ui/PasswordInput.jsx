
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Input from './Input.jsx';

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);

  const toggle = (
    <button
      type="button"
      onClick={() => setVisible((v) => !v)}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      className="inline-flex items-center justify-center rounded-md p-1.5 text-muted hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {visible ? (
        <EyeOff size={18} aria-hidden="true" />
      ) : (
        <Eye size={18} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={toggle}
    />
  );
}
