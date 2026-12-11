import { useDispatch } from 'react-redux';
import { useTheme } from '@/context/ThemeContext';
import { updateSettings } from '@/features/auth/state/authSlice';
import api from '@/utils/httpMethods';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/utils/utils';
import { SettingsCard, SettingRow, Segmented } from './SettingsParts';

const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']];

export default function Appearance({ className }) {
  const dispatch = useDispatch();
  const {
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    language,
    setLanguage,
  } = useTheme();

  const ACCENTS = [
    { key: 'lightblue', color: '#5B8DEF', name: 'Sky Blue' },
    { key: 'mint', color: '#2DD4A0', name: 'Mint' },
    { key: 'orange', color: '#F58A38', name: 'Orange' },
    { key: 'purple', color: '#A78BFA', name: 'Violet' },
    { key: 'tomato', color: '#FF6B6B', name: 'Tomato' },
    { key: 'brown', color: '#92400E', name: 'Brown' },
  ];

  const handleThemeChange = async (newTheme) => {
    setTheme(newTheme);
    try {
      const resData = await api.put('/user-settings', { theme: newTheme });
      dispatch(updateSettings(resData.data));
    } catch (err) {
      console.error('Failed to save theme in DB');
    }
  };

  const handleAccentChange = async (newAccent) => {
    setAccentColor(newAccent);
    try {
      const resData = await api.put('/user-settings', {
        accentColor: newAccent,
      });
      dispatch(updateSettings(resData.data));
    } catch (err) {
      console.error('Failed to save accent in DB');
    }
  };

  const handleLanguageChange = async (newLang) => {
    setLanguage(newLang);
    try {
      const resData = await api.put('/user-settings', { language: newLang });
      dispatch(updateSettings(resData.data));
    } catch (err) {
      console.error('Failed to save language in DB');
    }
  };

  return (
    <SettingsCard title="Look" className={className}>
      <SettingRow label="Theme">
        <Segmented value={theme} options={THEMES} onChange={handleThemeChange} />
      </SettingRow>
      <SettingRow label="Colour">
        <div className="flex flex-wrap gap-2.5">
          {ACCENTS.map(({ key, color, name }) => (
            <button
              key={key}
              type="button"
              aria-label={name}
              aria-pressed={accentColor === key}
              title={name}
              onClick={() => handleAccentChange(key)}
              className={cn('h-8 w-8 rounded-[999px] border-[3px] border-bg2', accentColor === key && 'outline outline-2 outline-text')}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </SettingRow>
      <SettingRow label="Language">
        <Select value={language} onValueChange={handleLanguageChange}>
          <SelectTrigger aria-label="Language" className="h-10 w-[150px] rounded-[999px] bg-bg3">
            <SelectValue placeholder="Language" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="hi">हिंदी</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>
    </SettingsCard>
  );
}
