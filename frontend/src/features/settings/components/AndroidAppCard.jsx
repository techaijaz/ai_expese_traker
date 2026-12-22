import { Button } from '@/components/ui/button';
import { SettingsCard, SettingRow } from './SettingsParts';

export default function AndroidAppCard() {
  return (
    <SettingsCard title="Android app">
      <SettingRow label="Capistat for Android" hint="Adds expenses from your bank SMS. Allow installs from this browser when asked.">
        <Button asChild variant="secondary" size="sm">
          <a href="/downloads/capistat.apk" download="capistat.apk" aria-label="Download Android app">Download</a>
        </Button>
      </SettingRow>
    </SettingsCard>
  );
}
