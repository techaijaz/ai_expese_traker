import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import api from '@/utils/httpMethods';
import { Button } from '@/components/ui/button';
import { SettingsCard, SettingRow } from './SettingsParts';

export default function DataExport({ className }) {
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);

  const handleExport = async (format) => {
    format === 'csv' ? setExportingCsv(true) : setExportingJson(true);
    try {
      const res = await api.get(`/users/export?format=${format}`);
      toast.success(res.message || 'Export process started. The data will be sent to your email.');
    } catch (err) {
      if (err.response && err.response.data && err.response.data.message) {
        toast.error(err.response.data.message);
      } else {
        toast.error('Export failed. Please try again later.');
      }
    } finally {
      format === 'csv' ? setExportingCsv(false) : setExportingJson(false);
    }
  };

  const download = (format, busy) => (
    <Button variant="secondary" size="sm" aria-label={`Download ${format.toUpperCase()}`} disabled={busy} onClick={() => handleExport(format)}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      Download
    </Button>
  );

  return (
    <SettingsCard title="Your data" className={className}>
      <SettingRow label="Spreadsheet (CSV)" hint="Emailed to you as a ZIP file">
        {download('csv', exportingCsv)}
      </SettingRow>
      <SettingRow label="Full copy (JSON)" hint="Emailed to you as a ZIP file">
        {download('json', exportingJson)}
      </SettingRow>
    </SettingsCard>
  );
}
