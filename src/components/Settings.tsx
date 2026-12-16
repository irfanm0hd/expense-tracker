import { actions, exportJson } from '../lib/store';
import type { AppData } from '../lib/types';

export default function Settings() {
  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `money-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const restore = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as AppData;
      if (!Array.isArray(data.entries)) throw new Error('Not a Money Tracker backup');
      if (confirm(`Replace everything with the ${data.entries.length} rows in this backup?`)) actions.replaceAll(data);
    } catch (e) {
      alert(`Could not restore: ${e instanceof Error ? e.message : e}`);
    }
  };
  return (
    <div className="card">
      <h2>Your data</h2>
      <p className="muted small">
        Everything is stored in this browser only (localStorage). Nothing is sent to a server. Download a backup to keep a copy
        or to move to another device.
      </p>
      <div className="row">
        <button className="btn" onClick={download}>Download backup (.json)</button>
        <label className="btn">
          Restore from backup
          <input type="file" accept=".json" style={{ display: 'none' }} onChange={(e) => restore(e.target.files?.[0])} />
        </label>
        <button className="btn danger" onClick={() => confirm('Delete all data in this browser?') && actions.clearAll()}>
          Delete all data
        </button>
      </div>
    </div>
  );
}
