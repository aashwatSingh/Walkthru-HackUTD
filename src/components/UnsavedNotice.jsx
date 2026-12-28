import { useSyncExternalStore } from 'react';
import { TriangleAlert } from 'lucide-react';
import { hasUnsavedChanges, onUnsavedChange } from '../lib/dbService.js';

// Demo mode keeps everything in this browser. When its storage is full, say so: the screen would otherwise go on
// showing "submitted and locked" for something a reload throws away. Never shows on the live site.
export default function UnsavedNotice() {
  const unsaved = useSyncExternalStore(onUnsavedChange, hasUnsavedChanges);
  if (!unsaved) return null;
  return (
    <p role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-warn/45 bg-warn/10 p-3.5 text-sm text-[#ffe3a1]">
      <TriangleAlert size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden />
      <span><b>Not saved.</b> This browser’s storage is full, so your latest changes will be lost when you reload or close this page. Free some space for this site, or use the demo in a private window.</span>
    </p>
  );
}
