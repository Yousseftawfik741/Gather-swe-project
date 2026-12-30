import { useRef, useState } from 'react';
import { apiDownload } from '../../services/api';
import { requestData } from '../../services/eventWorkspaceApi';
import { downloadFile, Feedback, useMutation } from './shared';

const MAX_BYTES = 1024 * 1024;

export default function GuestCsvPanel({ path, onChange }) {
  const action = useMutation();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [issues, setIssues] = useState([]);
  const [contacts, setContacts] = useState(false);

  async function importGuests(e) {
    e.preventDefault();
    if (!file) return;
    setIssues([]);
    const saved = await action.run(async () => {
      if (file.size > MAX_BYTES) throw new Error('The file is larger than 1 MB.');
      try {
        return await requestData(`${path}/guests/import`, { method: 'POST', headers: { 'Content-Type': 'text/csv' }, body: file });
      } catch (error) {
        if (Array.isArray(error.data?.errors)) setIssues(error.data.errors);
        throw error;
      }
    }, 'Guest list imported.');
    if (saved) {
      setFile(null);
      if (input.current) input.current.value = '';
      onChange?.();
    }
  }

  async function exportGuests() {
    await action.run(async () => {
      downloadFile(await apiDownload(`${path}/guests/export${contacts ? '?includeContacts=true' : ''}`), 'guest-list.csv');
      return true;
    }, 'Guest list downloaded.');
  }

  return <section aria-label="Guest list file"><h3>Guest list file</h3>
    <p className="gi-note">Import up to 500 guests from a CSV file in UTF-8. The first line must be: name,email,phone,group. Create the groups first.</p>
    <Feedback action={action} />
    {issues.length > 0 && <ul>{issues.slice(0, 20).map((issue, i) => <li key={i}>{issue.row > 0 ? `Line ${issue.row}, ` : ''}{issue.field}: {issue.message}</li>)}{issues.length > 20 && <li>And {issues.length - 20} more.</li>}</ul>}
    <form onSubmit={importGuests}><label>Guest CSV file<input ref={input} type="file" accept=".csv,text/csv" onChange={e => { setFile(e.target.files?.[0] || null); setIssues([]); }} /></label>
      <div className="gather-integrated-actions"><button disabled={!file || action.busy}>Import guests</button></div></form>
    <label><span><input type="checkbox" checked={contacts} onChange={e => setContacts(e.target.checked)} /> Include email and phone in the download</span></label>
    <div className="gather-integrated-actions"><button type="button" disabled={action.busy} onClick={exportGuests}>Download guest list</button></div>
  </section>;
}
